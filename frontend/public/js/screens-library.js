/* Exercises: the tab, the page of one exercise, and the sheets that add or swap exercises. The owner's own exercises are in custom.js. */
(function () {
  const h = UI.h, pr = () => App.profile(), low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  // scope: 'yours', 'all' or a kind of equipment; null = yours as soon as there is something to show. part: body part tapped on the figure, was: the one before it. find: searching, from the first tap on the field until Cancel. away: the search field has scrolled off the screen. enter: the tab is being opened, not drawn again.
  const L = (App.screens.library = { q: '', scope: null, part: null, was: null, find: false, away: false, enter: true });

  // ---------- body parts and equipment ----------
  // The lower back counts as core for the weekly sets, but in a list it belongs to the back.
  const PARTS = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', core: 'Abs', 'full-body': 'Full body', cardio: 'Cardio', other: 'No muscle set' };
  const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'], KIT = { barbell: 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine', cable: 'Cable', bodyweight: 'Body weight', cardio: 'Cardio' };
  const partOf = (m) => (m === 'lower-back' ? 'back' : Engine.groupsOf({ primary: [m] })[0] || (PARTS[m] ? m : null));
  const partsOf = (ex, kind) => [...new Set((ex[kind || 'primary'] || []).map(partOf).filter(Boolean))];
  const mainPart = (ex) => (ex.equipment === 'cardio' ? 'cardio' : partsOf(ex)[0] || 'other');
  const lit = (p) => (!p ? {} : p === 'back' ? { back: 3, 'lower-back': 3 } : p === 'glutes' ? { glutes: 3, 'hip-abductors': 3, 'hip-adductors': 3 } : { [p]: 3 });
  const COVERS = { shoulders: ['front-delts', 'side-delts', 'rear-delts'], back: ['lats', 'upper-back'] };
  const covers = (a, b) => (COVERS[a] || []).includes(b), alike = (a, b) => a === b || covers(a, b) || covers(b, a);
  const words = (list) => (list || []).filter((m) => !list.some((k) => covers(k, m))).map((m) => (m === 'cardio' ? 'heart and lungs' : UI.muscle(m).toLowerCase())); // "shoulders, front delts" says one thing twice
  const say = (list) => { const t = words(list).join(', '); return t.charAt(0).toUpperCase() + t.slice(1); };
  const kit = (ex) => (ex.equipmentNote === 'other' ? 'Other equipment' : UI.equip(ex));

  // ---------- what the owner has done ----------
  let memo = {}; // last result of every exercise, most recent first, worked out once per change of the data
  const known = () => { if (memo.s !== Store.sessions || memo.p !== Store.profile) memo = { s: Store.sessions, p: Store.profile, map: new Map(Engine.recentExercises(Store.sessions).map((r) => [r.ex.id, r])) }; return memo.map; };
  const own = () => (Store.profile && Store.profile.custom) || [];
  const bare = (ex) => !!ex.custom && !(ex.primary || []).length; // his own, but he has not said what it trains
  const yours = () => { const k = known(), fresh = own().filter((e) => !k.has(e.id)).reverse(); return fresh.concat([...k.values()].map((r) => r.ex)); }; // new ones of his own first, then by the last time he did them
  const yoursFirst = (list) => { const k = [...known().keys()], at = (e) => (k.indexOf(e.id) + 1 || 1e6); return list.slice().sort((a, b) => at(a) - at(b)); };
  const range = (ex) => { const [a, b] = Engine.repRangeFor(ex, pr()); return `${a === b ? a : `${a}–${b}`} ${ex.timed ? 'seconds' : 'reps'}`; };
  const cardioLine = (ex) => `${ex.cardio && ex.cardio.intensity === 'vigorous' ? 'Hard' : 'Moderate'} · ${((ex.cardio || {}).defaults || {}).minutes || 20} min`;
  const lastLine = (r) => `${r.best ? App.fmtSet(r.ex, r.best) : `${r.minutes} min`} · ${UI.ago(r.date)}`;
  // the line under a name: the last result, or what it needs and what it works
  const line = (ex) => { const r = known().get(ex.id); if (r) return lastLine(r); if (ex.equipment === 'cardio') return cardioLine(ex); const m = words(ex.primary).join(', '); return bare(ex) ? 'Your own · needs details' : `${ex.custom ? 'Your own · ' : `${kit(ex)} · `}${m || low(kit(ex))}`; };
  const freshLine = (ex) => (known().has(ex.id) || ex.custom || ex.equipment === 'cardio' ? line(ex) : `New for you · ${range(ex)}`);

  // ---------- lists ----------
  const block = (title, items, draw, note) => (items.length ? `<section>${title ? `<div class="lb-lab"><h2 class="clip">${h(title)}</h2>${note ? `<span>${h(note)}</span>` : ''}</div>` : ''}<div class="list">${items.map(draw).join('')}</div></section>` : '');
  const byPart = (list, draw) => Object.keys(PARTS).map((p) => { const items = yoursFirst(list.filter((e) => mainPart(e) === p)); return block(p === 'glutes' ? 'Glutes and hips' : PARTS[p], items, draw, items.length); }).join('');
  // one body part: the exercises that train it directly, his own first and of those the ones made for it, then the ones where it only helps. A press only steadies the back: like in the weekly sets it does not count there.
  const onePart = (list, p, draw) => {
    const name = low(PARTS[p]), at = (e) => partsOf(e).indexOf(p), k = known(); const direct = yoursFirst(list.filter((e) => at(e) >= 0).sort((a, b) => at(a) - at(b))), mine = direct.filter((e) => k.has(e.id) || e.custom).sort((a, b) => (at(a) > 0) - (at(b) > 0)), rest = direct.filter((e) => !mine.includes(e));
    return block('Yours', mine, draw) + block(mine.length ? `More for ${name}` : PARTS[p], rest, draw, rest.length) + block(`Also works ${name}`, list.filter((e) => at(e) < 0 && e.equipment !== 'cardio' && !(p === 'back' && /push/.test(e.movement)) && partsOf(e, 'secondary').includes(p)), draw);
  };
  const results = (q, draw, add) => {
    const all = App.exSearch(App.allExercises(), q), k = known(), fit = new Map(all.map((e) => [e, App.exScore(e, q)])); const hit = all.filter((e) => fit.get(e)).map((e) => [e, fit.get(e) + (k.has(e.id) || e.custom ? 0.3 : 0)]).sort((a, b) => b[1] - a[1]).map(([e]) => e), near = all.filter((e) => !fit.get(e)), name = q.trim().replace(/\s+/g, ' '); // among equal matches the ones he knows come first
    const offer = hit.some((e) => e.name.toLowerCase() === name.toLowerCase()) ? '' : `<button class="li lb-offer" data-action="${add}" data-q="${h(name)}"><span class="tile">${UI.icon('plus')}</span><span class="sp"><b class="lb-name">Add “${h(name)}”</b><span class="cap">As your own exercise</span></span></button>`;
    const wrap = (html) => (html ? `<div class="list lb-end">${html}</div>` : ''); if (!all.length) return `<div class="empty"><h2>Nothing called “${h(name)}”</h2><p>Check the spelling, or add it as your own.</p></div>${wrap(offer)}`;
    if (!hit.length) return block('No exact match. Close to it', near.slice(0, 3), draw) + wrap(offer) + block('Or one of these', near.slice(3), draw); // the offer has to show above the keyboard
    return block(`${hit.length} ${hit.length === 1 ? 'match' : 'matches'}`, hit, draw) + block('Close to it', near, draw) + wrap(offer);
  };
  const chip = (act, v, label, on, cls) => `<button class="chip ${on ? 'on' : ''} ${cls || ''}" data-action="${act}" data-v="${h(v)}" aria-pressed="${!!on}">${label}</button>`;
  const swapIn = (box) => { box.classList.remove('lb-in'); void box.offsetWidth; box.classList.add('lb-in'); }; // new content for a filter or a tab rises in; typing and new data just redraw
  const centre = (rail, el, smooth) => { if (el) rail.scrollTo({ left: el.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' }); }; // the chosen chip is never out of sight
  const lightChips = (box, on) => UI.qa('.chip', box).forEach((c) => { const v = on(c.dataset); c.classList.toggle('on', v); c.setAttribute('aria-pressed', v); });

  // ---------- search field ----------
  const field = (id, q, hint) => `<div class="search">${UI.icon('search')}<input class="input" id="${id}" type="search" value="${h(q)}" placeholder="${h(hint)}" aria-label="${h(hint)}" enterkeyhint="search" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false"><button class="clear ${q ? '' : 'hidden'}" aria-label="Clear">${UI.icon('x')}</button></div>`;
  // Typing redraws only the list. Pressing search or moving the list puts the keyboard away.
  const bindSearch = (el, area, changed, moved) => {
    const x = UI.q('.clear', el.parentNode), tell = () => { x.classList.toggle('hidden', !el.value); changed(el.value); };
    el.addEventListener('input', tell); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) el.blur(); });
    x.addEventListener('mousedown', (e) => e.preventDefault()); // the field keeps the focus, so the keyboard stays
    x.addEventListener('click', () => { el.value = ''; tell(); el.focus({ preventScroll: true }); });
    area.addEventListener('touchmove', () => { if (document.activeElement !== el) return; if (moved) moved(); el.blur(); }, { passive: true });
  };
  const count = () => App.allExercises().length;

  // ---------- the tab ----------
  const scope = () => (L.scope && (L.scope !== 'yours' || yours().length) ? L.scope : yours().length ? 'yours' : 'all');
  // two layers, so the new colour fades in over the old one
  const bodies = () => ['front', 'back'].map((view) => `<span class="lb-body">${Fig.body(lit(L.was), { view, h: 276 })}${L.part !== L.was ? Fig.body(lit(L.part), { view, h: 276, cls: 'lb-lit' }) : ''}</span>`).join('');
  const chips = () => { const s = scope(); return `${L.part ? `<span class="lb-keep"><button class="chip lb-part" data-action="lb-part" aria-label="Remove the filter ${PARTS[L.part]}"><i></i>${PARTS[L.part]}${UI.icon('x')}</button></span>` : ''}${yours().length ? chip('lb-scope', 'yours', 'Yours', s === 'yours') : ''}${chip('lb-scope', 'all', 'All', s === 'all')}${Object.keys(KIT).map((k) => chip('lb-scope', k, KIT[k], s === k)).join('')}`; };
  const row = (ex) => `<button class="li" data-action="open-ex" data-ex="${h(ex.id)}">${Fig.thumb(ex)}<span class="sp"><b class="lb-name">${h(ex.name)}</b><span class="cap clip">${h(line(ex))}</span></span></button>`;
  const guides = () => { const g = (window.EVIDENCE && EVIDENCE.guides) || []; return g.length ? `<div class="lab">Good to know</div><div class="rail lb-guides" id="lb-guides">${g.map((x, i) => `<button data-action="lb-guide" data-i="${i}">${UI.icon('book')}${h(x.title)}</button>`).join('')}</div>` : ''; };
  const list = () => {
    if (L.q.trim()) return results(L.q, row, 'ex-new'); const s = scope(), p = L.part, all = App.allExercises(), some = s === 'yours' || s === 'all' ? all : all.filter((e) => e.equipment === s);
    const none = p && s === 'yours' && !yours().some((e) => partsOf(e).includes(p)) ? `<p class="cap lb-say">You have not trained your ${h(low(PARTS[p]))} yet. Here is everything.</p>` : '';
    if (p) return none + (onePart(some, p, row) || `<div class="empty"><h2>No ${h(low(KIT[s] || ''))} exercise for ${h(low(PARTS[p]))}</h2></div><button class="li plain lb-more" data-action="lb-scope" data-v="all"><b class="sp">All exercises for ${h(low(PARTS[p]))}</b>${UI.icon('chev')}</button>`) + guides();
    return (s === 'yours' ? `${block('', yours(), row)}<button class="li plain lb-more" data-action="lb-scope" data-v="all"><b class="sp">All ${count()} exercises</b>${UI.icon('chev')}</button>` : byPart(some, row)) + guides();
  };
  L.render = () => `<div class="lb ${L.find ? 'lb-find' : ''} ${L.q.trim() ? 'lb-q' : ''}" id="lb"><header class="stage lb-stage"><div class="hd"><h1>Exercises</h1><button class="ib" data-action="ex-new" aria-label="Add your own exercise">${UI.icon('plus')}</button></div><div class="lb-seek">${field('lb-q', L.q, `Search ${count()} exercises`)}<button class="lb-cancel" data-action="lb-cancel">Cancel</button></div>
    <div class="lb-fold"><div><div class="lb-bodies" id="lb-bodies" role="img" aria-label="Tap a muscle to see its exercises">${bodies()}<span class="lb-hint ${L.part ? 'off' : ''}">Tap a muscle</span></div></div></div></header>
    <div class="lb-bar ${L.away ? 'on' : ''}" id="lb-bar"><button class="ib" data-action="lb-seek" aria-label="Search">${UI.icon('search')}</button><div class="rail" id="lb-chips">${chips()}</div></div><div id="lb-list">${list()}</div></div>`;
  const drawList = (fresh) => { const box = UI.el('lb-list'); if (!box) return; box.innerHTML = list(); Fig.paint(box); if (fresh) swapIn(box); };
  // a new filter starts at the top of its list, unless the top is still in view
  const toTop = () => { const box = UI.el('lb-list'), bar = UI.el('lb-bar'); if (!box) return; const y = box.getBoundingClientRect().top - bar.getBoundingClientRect().bottom; if (y < 0) window.scrollBy(0, y); };
  const setPart = (p) => { L.was = L.part; L.part = p; UI.haptic(); const box = UI.el('lb-bodies'); UI.qa('.lb-body', box).forEach((el) => el.remove()); box.insertAdjacentHTML('afterbegin', bodies()); Fig.paint(box); L.was = p; UI.q('.lb-hint', box).classList.toggle('off', !!p); const bar = UI.el('lb-chips'); bar.innerHTML = chips(); centre(bar, UI.q('.chip.on', bar)); drawList(true); toTop(); };
  L.mount = () => {
    const el = UI.el('lb-q'), box = UI.el('lb'); if (!el) return; Fig.paint(UI.el('lb-bodies')); // before the pictures in the list, which are painted when they come near
    // While he searches the figure folds away, so the list starts right under the field instead of behind the keyboard. Putting the keyboard away without having typed ends the search, but not when it was the list he moved: that would jump under his finger.
    // The filters come to stand where the field was: UI.changed keeps the second of two quick taps off them. Here and wherever else something glides away under the finger it holds 200 ms longer than usual.
    let drag = false; bindSearch(el, UI.el('lb-list'), (v) => { L.q = v; box.classList.toggle('lb-q', !!v.trim()); drawList(); if (window.scrollY > 0) window.scrollTo(0, 0); }, () => { drag = true; });
    el.addEventListener('focus', () => { drag = false; if (!L.find) UI.changed(200); L.find = true; box.classList.add('lb-find'); });
    el.addEventListener('blur', () => setTimeout(() => { if (drag || L.q || !el.isConnected || document.activeElement === el) return; L.find = false; box.classList.remove('lb-find'); }, 200)); // not at once: a tap on a row must still hit that row
    UI.el('lb-bodies').addEventListener('click', (e) => { let p = Fig.muscleAt(e); if (!p) return; if (p === 'core' && e.target.dataset.view === 'back') p = 'back'; UI.changed(); setPart(p === L.part ? null : p); });
    const bar = UI.el('lb-bar'); new IntersectionObserver((es) => { if (!el.isConnected) return; L.away = !es[es.length - 1].isIntersecting; bar.classList.toggle('on', L.away); }, { rootMargin: `-${Math.round(parseFloat(getComputedStyle(bar).top) || 0)}px 0px 0px` }).observe(el); // the field has scrolled away: a search button slides in beside the filters
    if (L.enter) { L.enter = false; const rail = UI.el('lb-chips'); centre(rail, UI.q('.chip.on', rail)); }
    if (App.params.exId) { const id = App.params.exId; App.params = {}; App.exercisePage(id); }
  };
  L.leave = () => { L.q = ''; L.part = L.was = null; L.find = L.away = false; L.enter = true; };
  App.actions['lb-part'] = () => { UI.changed(200); setPart(null); };
  App.actions['lb-seek'] = () => { UI.haptic(); window.scrollTo(0, 0); UI.el('lb-q').focus({ preventScroll: true }); };
  App.actions['lb-cancel'] = () => { UI.changed(200); const el = UI.el('lb-q'); L.q = el.value = ''; L.find = false; el.blur(); UI.q('#lb .clear').classList.add('hidden'); UI.el('lb').classList.remove('lb-find', 'lb-q'); drawList(true); window.scrollTo(0, 0); };
  App.actions['lb-scope'] = (b) => { UI.changed(200); L.scope = b.dataset.v; UI.haptic(); const bar = UI.el('lb-chips'); lightChips(bar, (d) => d.v === L.scope); centre(bar, UI.q('.chip.on', bar), true); drawList(true); toTop(); };
  App.actions['lb-guide'] = (b) => { const g = EVIDENCE.guides[+b.dataset.i]; if (g) UI.sheet(`<h2>${h(g.title)}</h2><div class="lb-guide">${g.html}</div>`); };
  App.actions['ex-new'] = (b) => App.newExerciseSheet(b.dataset.q || '', (id) => { L.q = ''; L.find = false; UI.closeSheet(); if (App.tab === 'library') App.render(); App.exercisePage(id); });

  // ---------- one exercise ----------
  const P = [], top = () => P[P.length - 1]; let placed = null; // open exercise pages, the front one last; the exercise whose figure was on screen last
  const back = `<button class="ib back" data-action="page-close" aria-label="Back">${UI.icon('back')}</button>`;
  // two or three choices with a pill that glides to the chosen one; tabs = it switches what is shown below
  const glide = (act, names, i, cls, tabs) => `<div class="seg lb-glide ${cls || ''}" role="${tabs ? 'tablist' : 'radiogroup'}" style="--n:${names.length};--i:${i}"><i aria-hidden="true"></i>${names.map((t, k) => `<button type="button" role="${tabs ? 'tab' : 'radio'}" aria-${tabs ? 'selected' : 'checked'}="${k === i}" class="${k === i ? 'on' : ''}" data-action="${act}" data-i="${k}">${t}</button>`).join('')}</div>`;
  L.glide = glide;
  L.glideTo = (b) => { const box = b.parentNode, i = +b.dataset.i; box.style.setProperty('--i', i); UI.qa('button', box).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-checked', x === b); }); return i; };
  const TABS = ['how', 'history', 'adjust'];
  // opts: tab = 'how' | 'history' | 'adjust'; from: 'workout' = no button at the bottom; pick = { on(), label(), run(), other(id) } when a sheet waits for a choice
  App.exercisePage = (id, opts) => {
    if (!Engine.ex(id)) { UI.toast('That exercise was deleted'); return; } const o = opts || {};
    const st = { id, o, tab: TABS.includes(o.tab) ? o.tab : 'how', drawn: false, slow: false, wrong: false, held: Fig.calm(), stuck: false, min: 0, open: {}, other: {}, at: performance.now(), save: L.saver((patch) => savePref(id, patch), leaveField) }; P.push(st);
    UI.page(() => pageHtml(st), { cls: 'lb-page', foot: o.from !== 'workout', mount: () => mountPage(st), onClose: () => { P.splice(P.indexOf(st), 1); clearTimeout(st.wait); st.save.flush(true); if (placed === id) placed = null; Fig.speed(1); if (Fig.calm()) Fig.play(false); if (st.wrong) Fig.mistake(false); } }); // the workout may show the same figure next
  };
  L.pageOf = () => (top() || {}).id;
  App.actions['open-ex'] = (b) => { const id = b.dataset.ex, pick = top() && top().o.pick; App.exercisePage(id, { tab: b.dataset.tab, from: b.dataset.from, pick: pick && pick.other(id) }); };

  const form = (st) => glide('ex-form', ['Right form', 'Common mistake'], st.wrong ? 1 : 0, `lb-form ${st.wrong ? 'bad' : ''}`);
  const loaded = () => !!Fig.mistakeText('bench-press'); // the texts of the mistakes come with the 3D
  // Pausing keeps the 3D drawing the same picture, so after two minutes the figure goes on by itself and can come to rest like always
  const pace = (st) => Fig.speed(st.held ? 0 : st.slow ? 0.5 : 1);
  const holdBtn = (on) => `<button class="ib" data-action="ex-hold" aria-label="${on ? 'Play' : 'Pause'}" aria-pressed="${on}">${UI.icon(on ? 'play' : 'pause')}</button>`;
  // With Reduce Motion (Fig.calm) the figure stands still until he presses Play.
  const hold = (st, on) => { clearTimeout(st.wait); if (st.held === on) return; st.held = on; if (on && !Fig.calm()) st.wait = setTimeout(() => hold(st, false), 120000); if (top() !== st) return; pace(st); if (Fig.calm()) Fig.play(!on); UI.q('#page [data-action=ex-hold]').outerHTML = holdBtn(on); };
  const dots = (ex) => {
    const main = ex.primary || [], also = (ex.secondary || []).filter((m) => !main.some((k) => k === m || covers(k, m))); if (!main.length) return '<span>No muscles set yet</span>';
    return `<span><i></i>${h(say(main))}</span>${also.length ? `<span><i class="also"></i>${h(say(also))}</span>` : ''}`;
  };
  const facts = (ex) => {
    const f = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`; let out;
    if (ex.equipment === 'cardio') { const c = ex.cardio || {}, d = c.defaults || {}; out = f(d.minutes || 20, 'minutes') + f(c.intensity === 'vigorous' ? 'Hard' : 'Moderate', 'effort') + (d.incline > 1 ? f(`${d.incline}%`, 'incline') : d.speedKmh ? f(d.speedKmh, 'km/h') : ''); }
    else { const p = pr(), [a, b] = Engine.repRangeFor(ex, p); out = f(a === b ? a : `${a}–${b}`, ex.timed ? 'seconds' : ex.unilateral ? 'reps a side' : 'reps') + (ex.timed ? f(Engine.DEFAULTS.sets[p.experience || 'beginner'].normal, 'sets') : f(Engine.rirFor(ex, p), 'left on set 1')) + f(UI.clock(Engine.restFor(ex, p.settings, p)), 'rest'); }
    return `<div class="stats lb-facts">${out}</div>`;
  };
  const foot = (ex, st) => {
    const bar = (act, label, cls) => `<div class="foot-bar"><button class="btn ${cls || ''}" data-action="${act}">${label}</button></div>`; if (st.o.from === 'workout') return ''; if (st.o.pick) return bar('ex-pick', h(st.o.pick.label()), st.o.pick.on() ? 'q' : '');
    const s = App.live.session || Store.activeSession(); if (!s) return bar('ex-add', 'Start a workout with this'); if (s.exercises.some((x) => x.exId === ex.id)) return bar('ex-go', 'In your workout. Open it', 'q');
    return bar('ex-add', App.isStale(s) || s.date !== Engine.today() ? `Add to the workout from ${h(UI.fmtDate(s.date, { month: 'short', day: 'numeric' }))}` : 'Add to workout');
  };
  const pageHtml = (st) => {
    const ex = Engine.ex(st.id); if (!ex) return `<header class="stage"><div class="hd">${back}<h1>Not here</h1></div><div style="height:16px"></div></header><div class="empty"><h2>This exercise was deleted</h2></div>`;
    return `<header class="stage lb-top"><div class="hd">${back}<span class="sp"></span>${ex.custom ? `<button class="ib lb-word" data-action="cx-edit" data-ex="${h(ex.id)}">Edit</button>` : ''}</div>${Fig.slot(ex, `lb-fig ${loaded() ? 'ready' : ''}`)}<div class="shade"></div>
        <div class="lb-tools ${ex.custom ? 'low' : ''}"><button class="ib lb-word" data-action="ex-side" aria-label="Turn the figure">Turn</button>${ex.custom ? '' : `<button class="ib lb-word" data-action="ex-slow" aria-label="Half speed" aria-pressed="${st.slow}">½×</button>${holdBtn(st.held)}`}</div>
        <div class="lb-copy">${Fig.mistakeText(ex.id) ? form(st) : ''}<h1>${h(ex.name)}</h1><div class="lb-dots">${dots(ex)}</div></div></header>
      ${facts(ex)}<div class="lb-stick ${st.stuck ? 'on' : ''}">${back}${glide('ex-tab', ['How to', 'Your history', 'Adjust'], TABS.indexOf(st.tab), 'lb-tabs', true)}</div><div class="lb-tab" id="lb-tab" style="min-height:${st.min}px">${tabHtml(ex, st)}</div>${foot(ex, st)}`;
  };
  const tabHtml = (ex, st) => ({ how, history: past, adjust }[st.tab](ex, st));
  // The figure starts over when another exercise was on screen in between: tell it again what the buttons say.
  const mountPage = (st) => {
    if (st.drawn) UI.el('page').getAnimations().forEach((a) => a.finish()); st.drawn = true; // back from a page above this one: it does not slide in a second time
    const again = placed !== st.id; placed = st.id; mountTab(st); const facts = UI.q('#page .lb-facts'), stick = UI.q('#page .lb-stick');
    if (facts) new IntersectionObserver((es) => { if (!facts.isConnected) return; st.stuck = !es[es.length - 1].isIntersecting; stick.classList.toggle('on', st.stuck); }, { root: UI.el('page'), rootMargin: `-${stick.offsetHeight + 40}px 0px 0px` }).observe(facts); // the back button of the header has scrolled away: one slides in beside the tabs
    Fig.load().then(() => setTimeout(() => {
      if (top() !== st) return; const copy = UI.q('#page .lb-copy'), h1 = copy && UI.q('h1', copy); if (copy && Fig.mistakeText(st.id)) { UI.qa('#page [data-action=ex-see]').forEach((b) => b.classList.remove('hidden')); if (!UI.q('.lb-form', copy)) { h1.insertAdjacentHTML('beforebegin', form(st)); h1.previousElementSibling.classList.add('late'); } } // the first time the text is only known once the 3D is there
      if (!again) return; pace(st); if (Fig.calm()) Fig.play(!st.held); if (st.wrong) Fig.mistake(true);
    }, 40), () => {}); // no 3D on this phone: the style sheet hides everything that needs it
  };
  const mountTab = (st) => { const root = UI.el('lb-tab'); if (!root) return; UI.qa('textarea', root).forEach(L.grow); if (st.tab === 'history') scrub(root); if (st.tab === 'adjust') st.save.bind(root); };
  App.actions['ex-side'] = () => { UI.haptic(); Fig.look(); };
  App.actions['ex-slow'] = (b) => { const st = top(); if (!st) return; st.slow = !st.slow; UI.haptic(); hold(st, false); pace(st); b.setAttribute('aria-pressed', st.slow); };
  App.actions['ex-hold'] = () => { const st = top(); if (st) { UI.haptic(); hold(st, !st.held); } };
  App.actions['ex-form'] = (b) => { const st = top(); if (!st || !Fig.mistake(b.dataset.i === '1')) return; UI.haptic(); if (!Fig.calm()) hold(st, false); st.wrong = L.glideTo(b) === 1; b.parentNode.classList.toggle('bad', st.wrong); };
  App.actions['ex-session'] = (b) => App.sessionPage(b.dataset.id); // not open-session: that one closes the sheet this page may stand on
  App.actions['ex-note'] = () => { UI.qa('#page .lb-tabs button')[2].click(); };
  App.actions['ex-see'] = () => { const st = top(), b = UI.qa('#page .lb-form button')[1]; if (!st || !b) return; UI.changed(200); UI.el('page').scrollTo({ top: 0, behavior: 'smooth' }); if (!st.wrong) setTimeout(() => App.actions['ex-form'](b), 250); };
  App.actions['ex-tab'] = (b) => {
    const st = top(), i = +b.dataset.i; if (!st || TABS[i] === st.tab) return; UI.haptic(); L.glideTo(b); st.tab = TABS[i];
    // the tabs stay where the thumb is: the page is kept long enough for that, and with the tabs stuck to the top the new content starts right under them
    const page = UI.el('page'), box = UI.el('lb-tab'), foot = UI.q('#page .foot-bar'), y = box.getBoundingClientRect().top, up = Math.min(0, y - UI.q('#page .lb-stick').getBoundingClientRect().bottom + 6), at = page.scrollTop + up;
    st.min = Math.max(0, Math.round(page.clientHeight - y + up - (foot ? foot.offsetHeight : 0))); box.style.minHeight = `${st.min}px`; box.innerHTML = tabHtml(Engine.ex(st.id), st); page.scrollTop = at; swapIn(box); mountTab(st); Fig.paint(box);
  };
  const early = (st) => !st || performance.now() - st.at < 450; // second half of a double tap on the row that opened the page
  App.actions['ex-add'] = () => { const st = top(); if (early(st)) return; UI.timer.unlock(); UI.haptic(); const open = Store.activeSession(); App.addToWorkout([st.id]); if (open) { UI.closeAll(); App.go('workout'); UI.toast(`${(Engine.ex(st.id) || {}).name} added`); } };
  App.actions['ex-go'] = () => { const st = top(); if (early(st)) return; UI.timer.unlock(); UI.closeAll(); App.go('workout', { exId: st.id }); };
  App.actions['ex-pick'] = () => { const st = top(); if (!early(st)) st.o.pick.run(); };

  // ---------- how to ----------
  const fold = (st, key, title, inner, aside) => (inner ? `<div class="lb-foldbox ${st.open[key] ? 'open' : ''}"><button data-action="ex-fold" data-k="${key}" aria-expanded="${!!st.open[key]}"><b class="sp">${title}</b>${aside ? `<span class="cap">${h(aside)}</span>` : ''}${UI.icon('chevd')}</button><div class="lb-panel"><div>${st.open[key] ? inner : ''}</div></div></div>` : '');
  const prose = (t) => h(t).replace(/(\d)-(?=\d)/g, '$1\u2060–\u2060'); // "15-30" as a proper range that stays on one line
  const setup = (ex) => `<p class="lb-p">${prose(ex.setup)}</p>`, photos = (ex) => (UI.photos(ex) ? `${UI.photos(ex)}<p class="cap lb-credit">Photos: free-exercise-db</p>` : ''), sources = (ex) => { const l = ex.sources || []; return l.length ? `<div class="lb-links">${l.map((u) => `<a href="${h(u)}" target="_blank" rel="noopener">${h(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>`).join('')}</div>` : ''; };
  const FOLDS = { setup, photos, sources };
  App.actions['ex-fold'] = (b) => { const st = top(), k = b.dataset.k, box = b.parentNode, on = !st.open[k]; st.open[k] = on; const inner = UI.q('.lb-panel > div', box); if (on) inner.innerHTML = FOLDS[k](Engine.ex(st.id)); void box.offsetWidth; box.classList.toggle('open', on); b.setAttribute('aria-expanded', on); };
  const how = (ex, st) => {
    const cues = ex.cues || [], bad = ex.mistakes || [];
    const similar = L.standIns(ex).slice(0, 6), note = prefs(st).note, knows = known().has(ex.id), needs = ex.equipment === 'cardio' ? '' : kit(ex);
    return `${note ? `<button class="card lb-mine" data-action="ex-note">${UI.icon('note')}<span>${h(note)}</span></button>` : ''}${ex.custom ? L.ownCard(ex) : ''}${!ex.setup ? '' : knows ? `<div class="lb-folds first">${fold(st, 'setup', 'Set up', setup(ex), needs)}</div>` : `<div class="lb-both"><h2 class="lab">Set up</h2>${needs ? `<span class="cap">${h(needs)}</span>` : ''}</div>${setup(ex)}`}
      ${cues.length ? `${knows ? '' : '<h2 class="lab">Do it</h2>'}<ol class="lb-steps">${cues.map((c) => `<li><p>${prose(c)}</p></li>`).join('')}</ol>` : ''}
      ${bad.length ? `<div class="lb-both"><h2 class="lab">Common mistakes</h2><button class="link ${Fig.mistakeText(ex.id) ? '' : 'hidden'}" data-action="ex-see">See one</button></div><ul class="lb-bad">${bad.map((m) => { const [a, ...b] = m.split(' — '), why = b.join(', '); return `<li>${UI.icon('x')}<p><b>${prose(a)}</b>${why ? `<span>${prose(why.charAt(0).toUpperCase() + why.slice(1))}</span>` : ''}</p></li>`; }).join('')}</ul>` : ''}
      ${ex.tips ? `<div class="card lb-tip"><b>Tip</b><p>${prose(ex.tips)}</p></div>` : ''}<div class="lb-folds">${fold(st, 'photos', 'Photos', photos(ex))}${fold(st, 'sources', 'Sources', sources(ex))}</div>
      ${similar.length > 1 ? `<div class="sec"><h2>${ex.equipment === 'cardio' ? 'Other cardio' : 'Works the same muscles'}</h2></div><div class="rail lb-sim" id="lb-sim">${similar.map(({ ex: e }) => `<button data-action="open-ex" data-ex="${h(e.id)}">${Fig.thumb(e, 'big')}<b>${h(e.name)}</b></button>`).join('')}</div>` : ''}`;
  };

  // ---------- your history ----------
  // Every workout it was done in, newest first. Two rounds in one workout are one entry, like in Engine.history; the hold of the warm-up stays apart, without its automatic note.
  const logs = (ex) => Store.sessions.filter((s) => s.status === 'done').flatMap((s) => {
    const out = [];
    for (const x of s.exercises || []) {
      if (x.exId !== ex.id) continue; const warm = /^From /.test(x.note || ''), note = warm ? '' : x.note || '', minutes = (x.cardio && x.cardio.minutes) || 0, sets = (x.sets || []).filter((t) => t.done && t.type !== 'warm' && (t.reps > 0 || t.sec > 0));
      const one = out.find((l) => l.warm === warm); if (!one) { out.push({ s, warm, note, minutes, sets }); continue; }
      one.sets = one.sets.concat(sets); one.minutes += minutes; one.note = [one.note, note].filter(Boolean).join(' · ');
    }
    return out;
  }).filter((l) => l.sets.length || l.note || l.minutes);
  const whole = (kg) => `${Math.round(Engine.toUser(kg, App.units()))} ${App.units()}`;
  // the one number that shows progress for this kind of exercise: { name, of(log) -> value or null, text(value), down: less is better }
  const measure = (ex, all) => {
    if (ex.equipment === 'cardio') return { name: 'Minutes', of: (l) => l.minutes || null, text: (v) => `${Math.round(v)} min` };
    const best = (l, f) => (l.sets.length ? Math.max(...l.sets.map(f)) : null); if (ex.timed) return { name: 'Longest hold', of: (l) => best(l, (t) => t.sec || 0) || null, text: (v) => `${Math.round(v)} s` };
    if (ex.inverted) return { name: 'Least help', of: (l) => (l.sets.length ? Math.min(...l.sets.map((t) => t.w || 0)) : null), text: (v) => (v ? App.fmtW(v) : 'none'), down: true };
    const loaded = all.some((l) => l.sets.some((t) => t.w > 0)); if (!loaded) return { name: 'Most reps in a set', of: (l) => best(l, (t) => t.reps || 0) || null, text: (v) => `${v} ${v === 1 ? 'rep' : 'reps'}` };
    const body = Engine.loadType(ex) === 'bodyweight' && ex.loadable ? App.bodyweightKg() || 0 : 0; // dips and pull-ups lift the body too: the number is what could hang on it for one rep, shown with a plus
    return { name: 'Estimated max', max: true, of: (l) => { const v = best(l, (t) => (t.w || body ? Engine.e1rm((t.w || 0) + body, t.reps, 0) : 0)); return v ? v - body : null; }, text: (v) => `${body ? '+' : ''}${whole(v)}` };
  };
  const better = (ex, a, b) => (ex.timed ? (a.sec || 0) - (b.sec || 0) : ex.inverted ? (b.w || 0) - (a.w || 0) || (a.reps || 0) - (b.reps || 0) : (a.w || 0) - (b.w || 0) || (a.reps || 0) - (b.reps || 0));
  const short = (ymd) => UI.fmtDate(ymd, ymd.slice(0, 4) === Engine.today().slice(0, 4) ? { month: 'short', day: 'numeric' } : { month: 'short', year: 'numeric' });
  let plot = null; // the numbers on screen: { m, pts: [{ v, date }] }, and with a line { xs, ys, peak: where the best value was first reached }
  // a curve through every point that never swings past them
  const smooth = (x, y) => {
    const n = x.length, d = [], m = [], t = [], f = (v) => v.toFixed(1); for (let i = 0; i < n - 1; i++) { d[i] = Math.max(0.01, x[i + 1] - x[i]); m[i] = (y[i + 1] - y[i]) / d[i]; }
    for (let i = 0; i < n; i++) t[i] = !i ? m[0] : i === n - 1 ? m[n - 2] : m[i - 1] * m[i] <= 0 ? 0 : (2 * m[i - 1] * m[i]) / (m[i - 1] + m[i]);
    return m.reduce((s, _, i) => `${s}C${f(x[i] + d[i] / 3)} ${f(y[i] + (t[i] * d[i]) / 3)} ${f(x[i + 1] - d[i] / 3)} ${f(y[i + 1] - (t[i + 1] * d[i]) / 3)} ${f(x[i + 1])} ${f(y[i + 1])}`, `M${f(x[0])} ${f(y[0])}`);
  };
  const trend = (m, pts) => {
    const W = Math.min(640, document.documentElement.clientWidth) - 64, H = 92, v = pts.map((p) => p.v), lo = Math.min(...v), hi = Math.max(...v), t = pts.map((p) => +Engine.parse(p.date)), span = t[t.length - 1] - t[0];
    const xs = pts.map((_, i) => 6 + (span ? (t[i] - t[0]) / span : i / (pts.length - 1)) * (W - 12)), y = (x) => 10 + ((m.down ? x - lo : hi - x) / (hi - lo)) * (H - 20), ys = v.map(y), peak = v.indexOf(m.down ? lo : hi); Object.assign(plot, { xs, ys, peak });
    const path = smooth(xs, ys);
    return `<svg class="lb-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(`${m.name}: ${m.text(v[0])} at first, ${m.text(v[v.length - 1])} now`)}"><path class="a" d="${path}L${xs[xs.length - 1].toFixed(1)} ${H}L${xs[0].toFixed(1)} ${H}Z"/><line class="at" x1="0" x2="0" y1="0" y2="${H}"/><path class="l" pathLength="1" d="${path}"/>${pts.length <= 24 ? pts.map((_, i) => `<circle class="${i === plot.peak ? 'peak' : ''}" cx="${xs[i].toFixed(1)}" cy="${ys[i].toFixed(1)}" r="3.5"/>`).join('') : ''}<circle class="on ${plot.peak === pts.length - 1 ? 'peak' : ''}" cx="${xs[xs.length - 1].toFixed(1)}" cy="${ys[ys.length - 1].toFixed(1)}" r="5.5"/></svg><div class="row between mini"><span>${h(short(pts[0].date))}</span><span>${h(short(pts[pts.length - 1].date))}</span></div>`;
  };
  // text above the line for one point: the value, when it was, and the change since the first time. Always three short lines, so nothing moves while a finger reads along.
  const reading = (i) => {
    const { m, pts } = plot, p = pts[i], d = m.down ? pts[0].v - p.v : p.v - pts[0].v, day = h(short(p.date)), last = i === pts.length - 1, same = Math.abs(d) < 0.23; const change = `<span class="${d > 0 ? 't-good' : ''}">${h(m.text(Math.abs(d)).replace('+', ''))} ${d > 0 === !m.down ? 'more' : 'less'}</span>`;
    return `<span class="cap">${h(m.name)}</span><b class="num">${h(m.text(p.v))}</b><span class="cap">${pts.length === 1 ? day : last ? (same ? 'Same as the first time' : `${change} than ${h(short(pts[0].date))}`) : !i ? `${day} · first time` : `${day} · ${same ? 'the same' : change}`}</span>`;
  };
  // A tap or a finger moving sideways reads single workouts; moving up and down scrolls the page and changes nothing.
  const scrub = (root) => {
    const svg = UI.q('.lb-line', root), box = UI.q('.lb-read', root); if (!svg) return; const p = plot; let at = p.pts.length - 1, from = null, on = false, hold = 0;
    const show = (e) => {
      const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * svg.viewBox.baseVal.width, i = p.xs.reduce((b, v, k) => (Math.abs(v - x) <= Math.abs(p.xs[b] - x) ? k : b), 0); if (i === at) return; at = i; UI.haptic();
      const dot = UI.q('.on', svg), line = UI.q('.at', svg); dot.setAttribute('cx', p.xs[i]); dot.setAttribute('cy', p.ys[i]); dot.classList.toggle('peak', i === p.peak); line.setAttribute('x1', p.xs[i]); line.setAttribute('x2', p.xs[i]); box.innerHTML = reading(i);
    };
    const begin = (e) => { on = true; clearTimeout(hold); svg.classList.add('touch'); show(e); }, end = () => { from = null; on = false; clearTimeout(hold); svg.classList.remove('touch'); };
    svg.addEventListener('pointerdown', (e) => { from = e; hold = setTimeout(() => { if (from) begin(e); }, 180); });
    svg.addEventListener('pointermove', (e) => { if (!from) return; if (on) show(e); else if (Math.abs(e.clientX - from.clientX) > 6) begin(e); });
    svg.addEventListener('pointerup', (e) => { if (from && !on) show(e); end(); }); svg.addEventListener('pointercancel', end);
  };
  // The target of the finish screen, from the day after on the one for a workout today, with what counts today, like sport the day before. Nothing while it is in the open workout, which shows its own.
  const next = (ex, last) => {
    const today = Engine.today(), open = App.live.session || Store.activeSession(); if (ex.equipment === 'cardio' || !last || (open && open.exercises.some((x) => x.exId === ex.id))) return '';
    const r = App.recommendNext(ex, last.s.date < today ? { date: today, preview: false } : null); if (r.isNew || !r.plan.length) return ''; const why = App.reasons(r.rationale, r.plan).main;
    return `<div class="lab">Next time</div><div class="li plain lb-next"><span class="sp"><b>${h(App.fmtSets(ex, r.plan))}</b>${why ? `<span class="cap">${h(why)}</span>` : ''}</span></div>`;
  };
  const past = (ex) => {
    const all = logs(ex); if (!all.length) return `<div class="empty"><h2>Not done yet</h2><p>${ex.equipment === 'cardio' ? 'Your minutes' : 'Your sets'} show up here after the first time.</p></div>`;
    const m = measure(ex, all), pts = all.slice().reverse().map((l) => ({ v: m.of(l), date: l.s.date })).filter((p) => p.v != null); const best = all.flatMap((l) => l.sets.map((t) => ({ t, date: l.s.date }))).reduce((a, b) => (!a || better(ex, b.t, a.t) >= 0 ? b : a), null); // the first time he did it, like the gold dot
    plot = { m, pts }; const chart = pts.some((q) => q.v !== pts[0].v) ? trend(m, pts) : ''; // the same every time: a flat line says nothing
    const said = (l) => { const r = l.sets.map((t) => t.rir), left = !ex.timed && r.some((v) => v != null) ? `${r.map((v) => (v == null ? '?' : v >= 5 ? '5+' : v)).join(', ')} ${r.length === 1 && r[0] === 1 ? 'rep' : 'reps'} left` : ''; return [UI.fmtDate(l.s.date, { weekday: 'short', month: 'short', day: 'numeric' }), left, l.warm ? 'in your warm-up' : '', l.s.approx ? 'from memory' : ''].filter(Boolean).join(' · '); };
    const gold = (l) => (((l.s.totals || {}).prs || []).some((q) => q.exId === ex.id) ? '<span class="pill gold">Record</span>' : '');
    return `${pts.length > 1 || (pts.length && m.max) ? `<div class="card lb-card"><div class="lb-reads"><div class="lb-read" aria-live="polite">${reading(pts.length - 1)}</div>${best && !ex.timed ? `<div><span class="cap">Best set</span><b class="num">${bigSet(ex, best.t)}</b><span class="cap">${h(short(best.date))}</span></div>` : ''}</div>${chart}</div>` : ''}${next(ex, all.find((l) => l.sets.length && !l.warm))}
      <div class="lab">${all.length === 1 ? 'Done once' : `Done ${all.length} times`}</div><div class="list lb-logs">${all.map((l) => `<button class="li plain" data-action="ex-session" data-id="${h(l.s.id)}"><span class="sp"><b>${l.sets.length ? h(App.fmtSets(ex, l.sets)) : l.minutes ? `${h(l.minutes)} min` : 'No sets'}${gold(l)}</b><span class="cap">${h(said(l))}</span>${l.note ? `<span class="lb-note">${h(l.note)}</span>` : ''}</span>${UI.icon('chev')}</button>`).join('')}</div>`;
  };
  // "45 lb × 10" with small units, for one line in big type
  const bigSet = (ex, t) => h(App.fmtSet(ex, t)).replace(/ (lb|kg|s|reps)\b/, ' <small>$1</small>').replace(' × ', ' <small>×</small> ');

  // ---------- fields that save themselves ----------
  // Fields report when they lose focus, chips at once. A number is selected as soon as he taps it (after the phone has put its cursor there), so typing replaces it: "9" behind "12" would be 129. The write waits until nobody is typing: new data redraws the page, and iOS would drop the keyboard.
  // write(patch) stores the changes; collect(field) reads a field whose text changed, on leaving it or when the app goes to the background.
  const savers = new Set();
  L.saver = (write, collect) => {
    const s = { patch: {}, said: null, root: null };
    const show = () => { if (!s.root || !s.said) return; const el = UI.q(`[data-saved="${s.said.k}"]`, s.root), left = 1700 - (performance.now() - s.said.at); if (!el || left <= 0) return; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), left); };
    s.put = (k, patch) => { Object.assign(s.patch, patch); s.said = { k, at: performance.now() }; show(); setTimeout(s.flush, 90); };
    s.flush = (now) => { if (!Object.keys(s.patch).length || (now !== true && UI.typing())) return; const p = s.patch; s.patch = {}; write(p); };
    s.bind = (root) => { savers.forEach((x) => { if (!x.root.isConnected) savers.delete(x); }); savers.add(s); if (s.root !== root) { s.root = root; root.addEventListener('focusout', (e) => { if (e.target.matches('[data-f]')) collect(e.target); setTimeout(s.flush, 90); }); root.addEventListener('focusin', (e) => { if (e.target.matches('.n[data-f]')) setTimeout(() => { if (document.activeElement === e.target) e.target.setSelectionRange(0, e.target.value.length); }, 60); }); } show(); };
    s.hide = () => { const a = document.activeElement; if (a && s.root.contains(a) && a.matches('[data-f]')) collect(a); s.flush(true); };
    return s;
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) savers.forEach((s) => s.hide()); });
  L.saved = (k) => `<span class="lb-saved" data-saved="${k}" role="status">Saved</span>`;
  L.grow = (el) => { if (window.CSS && CSS.supports('field-sizing', 'content')) return; const fit = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; }; fit(); el.addEventListener('input', fit); };
  // "Other" opens the keypad at once, with the old number selected; the page then scrolls the field above the keys
  L.typeIn = (id) => { const el = UI.el(id); if (el) { UI.changed(200); el.focus({ preventScroll: true }); el.setSelectionRange(0, el.value.length); } };
  L.wrong = (el) => { el.animate([0, -8, 7, -5, 3, 0].map((x) => ({ translate: `${x}px 0` })), { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 400, easing: 'ease-out' }); UI.haptic(true); };

  // Common ranges as chips, any other as two numbers. act is the action for both.
  const RANGES = { reps: [[5, 8], [6, 10], [8, 12], [10, 15], [12, 20]], sec: [[15, 30], [20, 40], [30, 60], [45, 90], [60, 120]] };
  L.ranges = (cur, usual, timed, open, act) => {
    const is = (a) => (r) => r[0] === a[0] && r[1] === a[1], all = RANGES[timed ? 'sec' : 'reps'].slice(); if (!all.some(is(usual))) all.push(usual); all.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const same = is(cur), other = open || !all.some(same);
    return `<div class="chips">${all.map((r) => chip(act, r.join('-'), r.join('–'), !other && same(r))).join('')}${chip(act, 'other', 'Other', other)}</div>${other ? `<div class="lb-pairs"><input class="input n" data-f="lo" id="${act}-lo" inputmode="numeric" autocomplete="off" maxlength="3" value="${cur[0]}" aria-label="From"><span>to</span><input class="input n" data-f="hi" id="${act}-hi" inputmode="numeric" autocomplete="off" maxlength="3" value="${cur[1]}" aria-label="To"><span>${timed ? 'seconds' : 'reps'}</span></div>` : ''}`;
  };
  // the two numbers as [low, high], or null when they make no sense
  L.readRange = (act, timed) => { const v = ['lo', 'hi'].map((k) => UI.num((UI.el(`${act}-${k}`) || {}).value)); if (v.some((n) => n == null || n < 1 || n > (timed ? 900 : 100))) return null; return v.map(Math.round).sort((a, b) => a - b); };

  // ---------- adjust ----------
  const savePref = (id, patch) => { const p = Object.assign({}, patch); Object.keys(p).forEach((k) => { if (p[k] == null) p[k] = firebase.firestore.FieldValue.delete(); }); Store.setExPref(id, p); };
  // his settings with what is not written yet
  const prefs = (st) => { const p = Object.assign({}, Store.exPref(st.id), st.save.patch); Object.keys(p).forEach((k) => { if (p[k] == null) delete p[k]; }); return p; };
  const withPrefs = (st, pref) => Object.assign({}, pr(), { exPrefs: Object.assign({}, pr().exPrefs, { [st.id]: pref }) });
  const STEPS = { lb: [2.5, 5, 10, 20], kg: [1, 2.5, 5, 10] };
  const adjust = (ex, st) => {
    const pref = prefs(st), units = App.units(), hist = Engine.history(Store.sessions, ex.id), step = Engine.incrementUser(ex, withPrefs(st, pref), hist), usual = Engine.incrementUser(ex, withPrefs(st, {}), hist); const steps = [...new Set(STEPS[units].concat(usual))].sort((a, b) => a - b), odd = st.other.step || !steps.includes(step);
    const weight = ex.equipment !== 'cardio' && !ex.timed && !(Engine.loadType(ex) === 'bodyweight' && !ex.loadable && !hist.some((l) => l.sets.some((t) => t.w))); const changed = pref.incrementKg || pref.increment || pref.repRange;
    return `<div class="pad lb-adjust"><div class="field"><div class="lb-both"><label for="ex-note">Note to yourself</label>${L.saved('note')}</div><textarea class="input" id="ex-note" data-f="note" maxlength="600" rows="3" placeholder="Seat height, grip, what to watch" autocapitalize="sentences">${h(pref.note || '')}</textarea></div>
      ${weight ? `<div class="field"><div class="lb-both"><span class="label">${ex.inverted ? 'Help goes down by' : 'Weight goes up by'}</span>${L.saved('step')}</div><div class="chips">${steps.map((v) => chip('ex-step', v, `${v} ${units}`, !odd && v === step)).join('')}${chip('ex-step', 'other', 'Other', odd)}</div>${odd ? `<div class="lb-pairs"><input class="input n" id="ex-step" data-f="step" inputmode="decimal" autocomplete="off" maxlength="6" value="${step}" aria-label="Weight step"><span>${units}</span></div>` : ''}</div>` : ''}
      ${ex.equipment === 'cardio' ? '' : `<div class="field"><div class="lb-both"><span class="label">${ex.timed ? 'Seconds per set' : 'Reps per set'}</span>${L.saved('range')}</div>${L.ranges(Engine.repRangeFor(ex, withPrefs(st, pref)), Engine.repRangeFor(ex, withPrefs(st, {})), ex.timed, st.other.range, 'ex-range')}</div><p class="help">The app picks your next sets from these numbers.</p>`}${changed ? '<button class="link" data-action="ex-reset">Reset to default</button>' : ''}</div>`;
  };
  const redrawAdjust = (st) => { const box = UI.el('lb-tab'); if (!box || top() !== st || st.tab !== 'adjust') return; const keep = UI.keepTyped(box); box.innerHTML = adjust(Engine.ex(st.id), st); keep(); mountTab(st); };
  const leaveField = (el) => {
    const st = top(), f = el.dataset.f; if (!st || el.value === el.defaultValue) return;
    if (f === 'note') { el.defaultValue = el.value; st.save.put('note', { note: el.value.trim() || null }); return; }
    if (f === 'step') { const v = UI.num(el.value), kg = v && Engine.fromUser(v, App.units()); if (!(v > 0) || kg > Engine.STEP_MAX_KG) { el.value = el.defaultValue; L.wrong(el); UI.toast(v > 0 ? 'That step is too big' : 'Type a number, like 5'); return; } el.defaultValue = el.value; st.save.put('step', { incrementKg: kg, increment: null }); return; }
    const r = L.readRange('ex-range', Engine.ex(st.id).timed); if (!r) { el.value = el.defaultValue; L.wrong(el); UI.toast('Type a number, like 8'); return; } el.defaultValue = el.value; st.save.put('range', { repRange: r });
  };
  App.actions['ex-step'] = (b) => { const st = top(), v = b.dataset.v; UI.haptic(); st.other.step = v === 'other'; if (v !== 'other') { const usual = Engine.incrementUser(Engine.ex(st.id), withPrefs(st, {}), Engine.history(Store.sessions, st.id)); st.save.put('step', { incrementKg: +v === usual ? null : Engine.fromUser(+v, App.units()), increment: null }); } redrawAdjust(st); if (v === 'other') L.typeIn('ex-step'); };
  App.actions['ex-range'] = (b) => { const st = top(), v = b.dataset.v; UI.haptic(); st.other.range = v === 'other'; if (v !== 'other') { const r = v.split('-').map(Number), usual = Engine.repRangeFor(Engine.ex(st.id), withPrefs(st, {})); st.save.put('range', { repRange: r[0] === usual[0] && r[1] === usual[1] ? null : r }); } redrawAdjust(st); if (v === 'other') L.typeIn('ex-range-lo'); };
  App.actions['ex-reset'] = () => { const st = top(); UI.haptic(); st.other = {}; st.save.put(Engine.ex(st.id).timed ? 'range' : 'step', { incrementKg: null, increment: null, repRange: null }); redrawAdjust(st); };

  // ---------- stand-ins, best first ----------
  // "isolation", "core" and "cardio" say what an exercise is, not how it moves: those are compared by their muscles only.
  const moveOf = (ex) => (!ex.movement || ['isolation', 'core', 'cardio'].includes(ex.movement) ? null : ex.movement);
  const PLAIN = /^(dumbbell|barbell|machine|cable|smith|seated|standing|bodyweight|body|weight|supported|bar|ez|one|arm|leg|lat|ab|triceps|up|on|and|the)$/; // words that say little about how an exercise feels; "incline" or "overhead" say a lot
  const sayings = (ex) => ex.name.toLowerCase().split(/[^a-z]+/).filter((w) => w && !PLAIN.test(w));
  const TOOL = { barbell: 'barbell', dumbbell: 'dumbbells', machine: 'machine', cable: 'cable', bodyweight: 'body weight' };
  L.standIns = (ex) => {
    const k = known(), p = pr(), plan = new Set(((p.program || {}).days || []).flatMap((d) => d.exercises.map((x) => x.exId))), mine = partsOf(ex), main = ex.primary || [], move = moveOf(ex), said = sayings(ex), cardio = ex.equipment === 'cardio'; if (!cardio && !mine.length) return [];
    return App.allExercises().filter((e) => e.id !== ex.id && (e.equipment === 'cardio') === cardio && Engine.equipmentOk(e, p) && !Engine.excludedByInjury(e.id, p)).map((e) => {
      const its = partsOf(e), theirs = e.primary || [], sameMove = !!move && e.movement === move, at = its.indexOf(mine[0]); if (!cardio && !sameMove && at < 0) return null;
      const lead = theirs[0] === main[0] ? 3 : alike(theirs[0], main[0]) ? 2 : 0, all = its.length === mine.length && main.every((m) => theirs.some((n) => alike(m, n)));
      const score = (sameMove ? 5 : 0) + lead + (at === 0 ? 3 : at > 0 ? 1 : 0) + Math.min(3, theirs.filter((m) => main.includes(m)).length) + (e.category === ex.category ? (ex.category === 'isolation' ? 3.5 : 1.5) : 0) + Math.min(2, sayings(e).filter((w) => said.includes(w)).length) * 1.5 + (k.has(e.id) ? 1.5 : 0) + (plan.has(e.id) ? 0.5 : 0) - (Engine.avoids(e.id, p) ? 20 : 0);
      const why = cardio ? cardioLine(e) : `${all ? 'Same muscles' : at === 0 && !sameMove ? `Also ${low(PARTS[mine[0]])}` : sameMove ? 'Same movement' : `Works ${low(PARTS[mine[0]])} too`}, ${e.equipmentNote === 'other' ? 'other equipment' : e.fixedBar ? 'fixed bar' : TOOL[e.equipment]}`;
      return { ex: e, score, why, last: Engine.avoids(e.id, p) }; // what he keeps taking out of his workouts goes to the end
    }).filter(Boolean).sort((a, b) => a.last - b.last || b.score - a.score);
  };

  // ---------- suggestions ----------
  // body parts that are due, most needed first; exercises already chosen for this workout count as done. A day of the plan is not about today: nothing is due there
  const due = (given) => {
    if (!known().size || A.plan) return []; const now = given.length ? [{ id: 'now', status: 'done', date: Engine.today(), exercises: given.map((id) => ({ exId: id, sets: [1, 2, 3].map(() => ({ done: true, reps: 1 })) })) }] : [];
    const n = Engine.muscleNeeds(now.concat(Store.sessions), pr()); return Object.keys(n).filter((g) => g !== 'core' && n[g].need >= Engine.DEFAULTS.need.due).sort((a, b) => n[b].need - n[a].need).slice(0, 2);
  };
  // For one body part: ones he has done, then the ones in his plan (the day that fits today first), then the ones he did in the last days (like in a planned day, see Engine.dayToday), then big lifts before small ones. What he always takes out is not suggested.
  const choices = (p) => {
    const prof = pr(), soon = Engine.addDays(Engine.today(), -Engine.DEFAULTS.habits.soon), days = (prof.program || {}).days || [], plan = Engine.rankDays(prof.program, Store.sessions, prof).flatMap((d) => days[d.index].exercises.map((x) => x.exId)), k = known(); const rank = (e) => (k.has(e.id) ? (k.get(e.id).date >= soon ? 1.5 : 0) : plan.includes(e.id) ? 1 + plan.indexOf(e.id) / 1000 : Engine.isCompound(e) ? 2 : 3);
    return yoursFirst(App.allExercises().filter((e) => mainPart(e) === p && Engine.equipmentOk(e, prof) && !Engine.excludedByInjury(e.id, prof) && !Engine.avoids(e.id, prof))).sort((a, b) => rank(a) - rank(b));
  };
  const suggested = (o) => {
    const given = o.exclude || [], seen = new Set(given), out = []; const take = (list, n) => { const r = []; for (const e of list) if (e && r.length < n && !seen.has(e.id)) { seen.add(e.id); r.push(e); } return r; };
    const near = Engine.ex(o.near || given[given.length - 1] || ''), k = known(); if (near) out.push([`Goes with ${near.name}`, take(Engine.goesWith(near.id, Store.sessions).filter((id) => !Engine.avoids(id, pr())).map((id) => Engine.ex(id)), 4)]);
    due(given).forEach((p) => out.push([`${PARTS[p]} ${/s$/.test(PARTS[p]) ? 'are' : 'is'} due`, take(choices(p), 3)]));
    if (!k.size) { const p = pr(), d = Engine.rankDays(p.program, Store.sessions, p)[0]; if (d) out.push([`From your plan, ${d.name}`, take(p.program.days[d.index].exercises.map((x) => Engine.ex(x.exId)), 8)]); }
    const late = Engine.addDays(Engine.today(), -Engine.DEFAULTS.need.restDays), rest = (r) => (r.date > late ? 1 : 0); out.push(['Recent', take([...k.values()].sort((a, b) => rest(a) - rest(b)).map((r) => r.ex), 8)]); return out; // what still rests comes last
  };

  // ---------- add and swap sheets ----------
  // The open one: { kind: 'add' | 'swap', o: options, picks: ids in the order they were tapped, q, part, kit, plan: opened from the page of a plan day, away: true while the new-exercise form is in its place }
  let A = null;
  const PART_CHIPS = [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['biceps', 'Biceps'], ['triceps', 'Triceps'], ['legs', 'Legs'], ['core', 'Abs'], ['forearms', 'Forearms']];
  const one = () => A.kind === 'swap' || A.o.single;
  const pickRow = (text) => (ex) => {
    const id = h(ex.id), on = A.picks.includes(ex.id), here = (A.o.exclude || []).includes(ex.id);
    return `<div class="li lb-pick ${on ? 'on' : ''}" data-row="${id}"><button class="lb-pic" data-action="as-look" data-ex="${id}" aria-label="Look at ${h(ex.name)}">${Fig.thumb(ex)}</button><button class="lb-hit" data-action="as-pick" data-ex="${id}" ${one() ? '' : `role="checkbox" aria-checked="${on}"`}><span class="sp"><b class="lb-name">${h(ex.name)}</b><span class="cap clip">${h(here ? 'Already added' : text(ex))}</span></span>${one() ? '' : `<span class="pick">${UI.icon('check')}</span>`}</button></div>`;
  };
  const sheetList = () => {
    const a = A, q = a.q.trim(); if (q) return results(q, pickRow(line), 'as-new');
    if (a.kind === 'swap') {
      const ex = Engine.ex(a.id), k = known(), free = (e) => !(a.o.exclude || []).includes(e.id), fits = (ex ? L.standIns(ex) : []).filter((x) => free(x.ex)), why = new Map(fits.map((x) => [x.ex.id, x.why])), items = fits.map((x) => x.ex); const text = (e) => { const r = k.get(e.id); return `${why.get(e.id)}${r && r.best ? ` · ${App.fmtSet(e, r.best)}` : ''}`; };
      const n = Math.min(6, fits.filter((x) => !x.last).length) || 6; if (items.length) return block('Best swaps', items.slice(0, n), pickRow(text)) + block('Also possible', items.slice(n), pickRow(text));
      return `<p class="cap lb-say">${ex && bare(ex) ? 'It has no muscles set, so the app cannot tell what is similar.' : 'Nothing else works the same muscles.'} Here is everything.</p>${block('Yours', yours().filter(free), pickRow(line))}<div class="lb-all">All exercises</div>${byPart(App.allExercises().filter(free), pickRow(line))}`;
    }
    let all = App.allExercises(); if (a.kit) all = all.filter((e) => e.equipment === a.kit);
    if (a.part) return (a.part === 'legs' ? byPart(all.filter((e) => LEGS.includes(mainPart(e))), pickRow(line)) : onePart(all, a.part, pickRow(line))) || '<div class="empty"><h2>Nothing with both</h2><p>Take one of the two filters off.</p></div>';
    if (a.kit) return byPart(all, pickRow(line));
    return suggested(a.o).map(([t, items]) => block(t, items, pickRow(freshLine))).join('') + `<div class="lb-all">All exercises</div>${byPart(all, pickRow(line))}`;
  };
  const sheetChips = () => {
    const d = due(A.o.exclude || []), isDue = (k) => d.some((p) => p === k || (k === 'legs' && LEGS.includes(p))); const order = PART_CHIPS.slice().sort((x, y) => isDue(y[0]) - isDue(x[0]));
    return `${chip('as-all', '', 'Suggested', !A.part && !A.kit)}${order.map(([k, t]) => chip('as-part', k, t, A.part === k, isDue(k) ? 'due' : '')).join('')}${Object.keys(KIT).map((k) => chip('as-kit', k, KIT[k], A.kit === k)).join('')}`;
  };
  const footHtml = () => {
    const n = A.picks.length; if (!n) return ''; const names = A.picks.slice().reverse().map((id) => (Engine.ex(id) || {}).name).filter(Boolean).join(', '); // the last one first: it is the one he just tapped
    return `<button class="btn lb-done" data-action="as-done"><b>${h(A.o.button ? A.o.button(n) : `Add ${n} ${n === 1 ? 'exercise' : 'exercises'}`)}</b><small class="clip">${h(names)}</small></button>`;
  };
  const openSheet = (a) => {
    A = a; const ex = a.kind === 'swap' ? Engine.ex(a.id) : null, title = a.o.title || (ex ? 'Swap exercise' : '');
    UI.sheet(`<div class="top lb-head">${title ? `<h2 class="lb-title">${h(title)}</h2>` : ''}${ex ? `<p class="cap clip">Instead of ${h(ex.name)}</p>` : ''}<div class="lb-bar2">${field('as-q', a.q, `Search ${count()} exercises`)}<button class="ib" data-action="sheet-close" aria-label="Close">${UI.icon('x')}</button></div>${ex ? '' : `<div class="rail" id="as-chips">${sheetChips()}</div>`}</div>
      <div class="sheet-scroll" id="as-list">${sheetList()}</div><div class="foot ${a.picks.length ? '' : 'hidden'}" id="as-foot">${footHtml()}</div>`, () => { if (a.away || A !== a) return; A = null; const k = a.picks.length; if (k && !a.used) UI.toast(`${k} ${k === 1 ? 'exercise' : 'exercises'} not added`, '', { label: 'Go back', run: () => openSheet(a) }); }, { tall: true, cls: `lb-sheet ${a.q.trim() ? 'lb-q' : ''}`, label: title || 'Add exercises' });
    a.away = false; UI.el('as-q').addEventListener('focus', () => { const c = UI.el('sheet').classList; if (!c.contains('lb-low')) UI.changed(200); c.add('lb-low'); }); bindSearch(UI.el('as-q'), UI.el('as-list'), (v) => { A.q = v; UI.el('sheet').classList.toggle('lb-q', !!v.trim()); drawSheet(); });
  };
  const drawSheet = (fresh) => { const box = UI.el('as-list'); box.innerHTML = sheetList(); box.scrollTop = 0; Fig.paint(box); if (fresh) swapIn(box); };
  const drawFoot = () => { const f = UI.el('as-foot'); if (!f) return; const was = !f.classList.contains('hidden'), n = A.picks.length; f.innerHTML = footHtml(); f.classList.toggle('hidden', !n); f.classList.toggle('in', !was && !!n); };
  const toggle = (id) => { const i = A.picks.indexOf(id), on = i < 0; if (on) A.picks.push(id); else A.picks.splice(i, 1); UI.haptic(); UI.qa(`[data-row="${CSS.escape(id)}"]`, UI.el('as-list')).forEach((r) => { r.classList.toggle('on', on); const c = UI.q('.lb-hit', r); if (c) c.setAttribute('aria-checked', on); }); drawFoot(); };
  const choose = (ids) => { const a = A; a.used = true; UI.closeSheet(); A = null; if (a.kind === 'swap') a.done(ids[0]); else if (a.o.onPick) a.o.onPick(ids); };
  // o: { title, button(n) -> text, single, exclude: ids already there, near: exercise in progress, onPick(ids) }
  App.addSheet = (o) => openSheet({ kind: 'add', o: o || {}, picks: [], q: '', part: null, kit: null, plan: UI.pageOpen() }); // a workout is not on a page
  App.swapSheet = (id, done, o) => openSheet({ kind: 'swap', id, done, o: Object.assign({ exclude: [id] }, o), picks: [], q: '' });

  App.actions['as-pick'] = (b) => { const id = b.dataset.ex, now = performance.now(); if (!A) return; if (A.kind === 'swap' && id === A.id) { UI.closeSheet(); return; } if (one()) { UI.haptic(); choose([id]); return; } if (A.last === id && now - A.lastAt < 350) return; A.last = id; A.lastAt = now; toggle(id); }; // a double tap must not take the pick back
  App.actions['as-done'] = () => { if (A && A.picks.length) { UI.haptic(); choose(A.picks.slice()); } };
  // what the button on an exercise page does while a sheet waits for a choice. Exercises opened from that page belong to the same choice, and picking one leads back to the sheet.
  const pickOf = (a, id) => ({ on: () => a.picks.includes(id), label: () => (a.kind === 'swap' ? 'Swap to this' : a.o.single ? 'Choose this' : a.picks.includes(id) ? 'Take it out again' : 'Pick this'), run: () => { while (top() && top().o.pick) UI.closePage(); if (one()) choose([id]); else toggle(id); }, other: (x) => pickOf(a, x) });
  App.actions['as-look'] = (b) => { if (A) App.exercisePage(b.dataset.ex, { pick: pickOf(A, b.dataset.ex) }); };
  const filter = (b, change) => { UI.changed(200); change(b.dataset.v); UI.haptic(); const box = UI.el('as-chips'); lightChips(box, (d) => (d.action === 'as-all' ? !A.part && !A.kit : d.action === 'as-part' ? A.part === d.v : A.kit === d.v)); centre(box, b, true); drawSheet(true); };
  App.actions['as-all'] = (b) => filter(b, () => { A.part = A.kit = null; });
  App.actions['as-part'] = (b) => filter(b, (v) => { A.part = A.part === v ? null : v; });
  App.actions['as-kit'] = (b) => filter(b, (v) => { A.kit = A.kit === v ? null : v; });
  // the form for a new exercise takes the place of this sheet; both ways out lead back to it with everything still picked
  App.actions['as-new'] = (b) => { const a = A; App.newExerciseSheet(b.dataset.q || '', (id) => { if (a.kind === 'swap' || a.o.single) { A = a; a.away = false; choose([id]); return; } if (a.used) { a.picks = []; a.used = false; } if (!a.picks.includes(id)) a.picks.push(id); a.q = ''; openSheet(a); }, { label: a.kind === 'swap' ? 'Save and swap' : a.o.single ? 'Save and choose' : 'Save and pick', onOpen: () => { a.away = true; }, onCancel: () => openSheet(a) }); };
})();
