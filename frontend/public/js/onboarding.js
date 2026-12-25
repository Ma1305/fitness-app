/* First run and "Edit profile": one question per screen on the dark stage. Drawn over #root with the tab bar off, which also keeps data updates from redrawing it. */
(function () {
  const h = UI.h;
  const GOALS = [['hypertrophy', 'Build muscle', '6 to 10 reps on big lifts, a little cardio'], ['recomp', 'Build muscle, lean up', 'The same, plus abs and more cardio'], ['strength', 'Get stronger', 'Heavy weights, 3 to 6 reps'], ['general', 'General fitness', 'Lifting and cardio in balance'], ['fatloss', 'Lose fat, keep muscle', 'Lifting to keep muscle, the most cardio']];
  const LEVELS = [['adaptive', 'Let the app decide', 'Best for most: your own sets decide'], ['beginner', 'New or coming back', 'Under 6 months, starts with fewer sets'], ['intermediate', '6 months to 2 years', 'The weight goes up after two good workouts'], ['advanced', 'Over 2 years', 'One more set per exercise, slower steps']];
  const EQUIP = [['barbell', 'Barbell and rack'], ['dumbbell', 'Dumbbells'], ['machine', 'Machines'], ['cable', 'Cables'], ['bodyweight', 'Pull-up bar, dip bars'], ['cardio', 'Treadmill, bike, rower']];
  const AREAS = [['lower-back', 'Lower back'], ['knees', 'Knees'], ['shoulders', 'Shoulders'], ['wrists', 'Wrists']];
  const WEEK = { fullbody: 'Full body every time, two workouts in turns.', upperlower: 'Two upper body and two lower body days.', five: 'Upper, lower, push, pull and legs.', ppl: 'Push, pull and legs, twice.' };
  App.GOAL_LABEL = Object.fromEntries(GOALS.map(([k, t]) => [k, t]));
  App.EXP_LABEL = Object.fromEntries(LEVELS.map(([k, t]) => [k, k === 'adaptive' ? 'The app decides' : t]));
  // a workout picked on Today belongs to the plan it was picked from; in another plan its number may not exist
  App.planChanged = () => { const t = App.screens.today; if (t && t.plan) { t.plan.day = null; t.plan.keep = []; } };
  // a swipe in from the left edge goes back, like everywhere on the iPhone
  App.swipeBack = (when, back) => {
    let from = null;
    document.addEventListener('touchstart', (e) => { const t = e.touches[0]; from = e.touches.length === 1 && t.clientX < 26 && !UI.sheetOpen() && !UI.pageOpen() && !UI.el('ask').open && when() ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
    document.addEventListener('touchend', (e) => { if (!from) return; const t = e.changedTouches[0], dx = t.clientX - from.x, dy = Math.abs(t.clientY - from.y); from = null; if (dx > 70 && dx > dy * 2) back(); }, { passive: true });
  };

  // plan: true marks the answers that decide what the program looks like
  const Q = [
    { id: 'name', name: 'Name', title: 'What is your name?', text: 'Only shown in this app.', kind: 'text' },
    { id: 'goal', name: 'Goal', title: 'What is your goal?', text: 'It sets your reps and how much cardio you get.', kind: 'one', list: GOALS, plan: true },
    { id: 'experience', name: 'Level', title: 'How long have you lifted?', text: 'It sets how fast the weight goes up.', kind: 'one', list: LEVELS, plan: true },
    { id: 'daysPerWeek', name: 'Days a week', title: 'How many days a week?', text: 'Pick what you can really keep up.', kind: 'grid', list: [2, 3, 4, 5, 6], plan: true },
    { id: 'sessionMinutes', name: 'Time per workout', title: 'How long is a workout?', text: 'More time means more exercises.', kind: 'grid', list: [30, 45, 60, 75, 90, 105, 120], unit: 'min', plan: true },
    { id: 'equipment', name: 'Equipment', title: 'What does your gym have?', text: 'Tap off what is missing.', kind: 'many', list: EQUIP, plan: true },
    { id: 'injuries', name: 'Injuries', title: 'Any injuries?', text: 'Heavy exercises for these stay out of your plan. If something hurts, stop and see a professional.', kind: 'many', list: AREAS, plan: true, free: true },
    { id: 'weight', name: 'Body weight', title: 'What do you weigh?', text: 'For calories, and for pull-ups and dips.', kind: 'number', free: true },
    { id: 'height', name: 'Height', title: 'How tall are you?', text: 'Your plan does not depend on it.', kind: 'number', free: true },
    { id: 'age', name: 'Age', title: 'How old are you?', text: 'It sets your heart rate zones for cardio.', kind: 'number', free: true },
    { id: 'restingHr', name: 'Resting heart rate', title: 'Your resting heart rate?', text: 'It makes the cardio zones more exact. Count your pulse for one minute before you get up.', kind: 'number', free: true },
  ];

  // q: id of the question shown, null = the list of answers; was: the answer before it was opened; sure: a body weight he was asked about
  const O = (App.onboarding = { q: null, data: null, start: null, editing: false, from: null, was: null, sure: null, at: 0 });
  const text = (v) => (v == null ? '' : String(v));
  const inches = (cm) => { const n = Math.round(cm / 2.54); return [Math.floor(n / 12), n % 12]; };
  const fill = (p) => {
    const units = Engine.units(p), kg = p.name ? App.bodyweightKg() : null, [ft, inch] = p.heightCm ? inches(p.heightCm) : ['', ''];
    return { name: p.name || '', units, goal: p.goal || 'hypertrophy', experience: p.experience || 'adaptive', daysPerWeek: +p.daysPerWeek || 3, sessionMinutes: +p.sessionMinutes || 60, equipment: (p.equipment || EQUIP.map((e) => e[0])).slice(), injuries: (p.injuries || []).slice(), weight: kg ? text(+kg.toFixed(1)) : '', tall: units === 'lb' ? 'ft' : 'cm', cm: text(p.heightCm), ft: text(ft), inch: text(inch), age: text(p.age), restingHr: text(p.restingHr) };
  };
  App.showOnboarding = (existing) => {
    App.chrome(false); const p = existing || Store.profile || {}; Object.assign(O, { editing: !!existing, from: { tab: App.tab, params: App.params, top: window.scrollY }, data: fill(p), start: fill(p), q: existing ? null : 'name', was: null, sure: null, top: 0 });
    // a first run that iOS threw out of memory goes on where it was
    if (!existing) { try { const d = JSON.parse(localStorage.getItem('ob') || 'null'); if (d && Date.now() - d.t < 864e5) { Object.assign(O.data, d.data); O.q = d.q; } } catch (e) { /* storage blocked */ } }
    draw('go');
  };
  const keep = () => { if (O.editing) return; try { localStorage.setItem('ob', JSON.stringify({ data: O.data, q: O.q, t: Date.now() })); } catch (e) { /* storage blocked */ } };

  // ---------- answers ----------
  // what is wrong with an answer, '' when it is fine; every number may stay empty
  const LIMITS = { age: [10, 100, 'Type your age in years, like 20.'], restingHr: [30, 130, 'Type beats per minute, like 62.'] };
  const problem = (q) => {
    const d = O.data;
    if (q.id === 'name') return d.name.trim() ? '' : 'Type a name to go on.';
    if (q.id === 'equipment') return d.equipment.length ? '' : 'Leave at least one on.';
    if (q.id === 'weight') { const kg = UI.num(d.weight); return !d.weight.trim() || (kg >= 25 && kg <= 300) ? '' : 'Type your weight in kg, like 62.5.'; }
    if (q.id === 'height') { const cm = height(d); return cm === null || (cm >= 100 && cm <= 250) ? '' : d.tall === 'ft' ? 'Type feet and inches, like 5 and 9.' : 'Type your height in cm, like 175.'; }
    const L = LIMITS[q.id]; if (!L || !d[q.id].trim()) return ''; const n = UI.num(d[q.id]); return n != null && n >= L[0] && n <= L[1] && Number.isInteger(n) ? '' : L[2];
  };
  // height in cm, null when left empty, NaN when it is not a number
  const height = (d) => {
    if (d.tall === 'cm') return d.cm.trim() ? Math.round(UI.num(d.cm) == null ? NaN : UI.num(d.cm)) : null;
    if (!d.ft.trim() && !d.inch.trim()) return null; const ft = UI.num(d.ft), inch = d.inch.trim() ? UI.num(d.inch) : 0; return ft == null || inch == null || inch < 0 || inch >= 12 ? NaN : Math.round((ft * 12 + inch) * 2.54);
  };
  // the answers as they are stored; an untouched height keeps its exact cm
  const stored = (d) => ({ name: d.name.trim(), goal: d.goal, experience: d.experience, daysPerWeek: +d.daysPerWeek, sessionMinutes: +d.sessionMinutes, equipment: EQUIP.map((e) => e[0]).filter((k) => d.equipment.includes(k)), injuries: AREAS.map((e) => e[0]).filter((k) => d.injuries.includes(k)), heightCm: d.ft === O.start.ft && d.inch === O.start.inch && d.cm === O.start.cm ? (UI.num(O.start.cm) || null) : height(d), age: UI.num(d.age), restingHr: UI.num(d.restingHr) });
  const newWeight = () => (O.data.weight.trim() && O.data.weight !== O.start.weight ? UI.num(O.data.weight) : null);
  // far from his last weight it is a slip or a number in pounds, which would bend every calculation with it: asked about once, as in the weigh-in
  const doubt = (q) => {
    const kg = q.id === 'weight' ? newWeight() : null, was = App.bodyweightKg(); if (!kg || !was || Math.abs(kg / was - 1) <= 0.15 || O.sure === kg) return ''; Object.assign(O, { sure: kg, at: performance.now() });
    const last = Store.body.find((b) => b.weightKg); return `${App.fmtBody(kg)}? It was ${App.fmtBody(was)}${last ? ` ${UI.ago(last.date)}` : ''}. Tap again if that is right.`;
  };
  const changes = () => { const a = stored(O.start), b = stored(O.data), out = {}; for (const k in b) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out[k] = b[k]; return out; };
  // only these decide what the program looks like; a new age or height must not throw away the owner's own changes to it
  const drives = (p) => JSON.stringify([p.goal, p.experience, +p.daysPerWeek, +p.sessionMinutes, (p.equipment || []).slice().sort(), (p.injuries || []).slice().sort()]);
  const rebuilds = () => { const p = Store.profile || {}; return !p.program || drives(p) !== drives(Object.assign({}, p, O.editing ? changes() : stored(O.data))); };
  const shown = (q) => {
    const d = O.data, many = (list, all, none) => { const on = list.filter(([k]) => d[q.id].includes(k)); return !on.length ? none : all && on.length === list.length ? all : on.map((x) => x[1].split(/,| and /)[0]).join(', '); };
    if (q.id === 'goal') return App.GOAL_LABEL[d.goal]; if (q.id === 'experience') return App.EXP_LABEL[d.experience]; if (q.id === 'equipment') return many(EQUIP, 'Full gym', 'None'); if (q.id === 'injuries') return many(AREAS, '', 'None');
    if (q.id === 'sessionMinutes') return `${d.sessionMinutes} min`; if (q.id === 'weight') return d.weight ? `${d.weight} kg` : ''; if (q.id === 'restingHr') return d.restingHr ? `${d.restingHr} a minute` : '';
    if (q.id === 'height') { const cm = stored(d).heightCm; return !cm ? '' : d.tall === 'cm' ? `${cm} cm` : `${inches(cm)[0]} ft ${inches(cm)[1]} in`; } return text(d[q.id]);
  };

  // ---------- one question ----------
  const isOn = (q, v) => (q.kind === 'many' ? O.data[q.id].includes(v) : String(O.data[q.id]) === String(v));
  const option = (q, [v, t, sub]) => `<button class="ob-opt ${isOn(q, v) ? 'on' : ''}" data-action="ob-pick" data-v="${v}" role="${q.kind === 'many' ? 'checkbox' : 'radio'}" aria-checked="${isOn(q, v)}"><span class="sp"><b>${t}</b>${sub ? `<span class="cap">${sub}</span>` : ''}</span><span class="ob-mark">${UI.icon('check')}</span></button>`;
  const field = (id, unit, o) => `<label class="ob-num"><input id="ob-${id}" data-k="${id}" inputmode="${o.dec ? 'decimal' : 'numeric'}" enterkeyhint="next" autocomplete="off" maxlength="6" value="${h(O.data[id])}" placeholder="${o.ph}" aria-label="${o.name}"><span>${unit}</span></label>`;
  const units = (k, list) => `<div class="seg ob-unit">${list.map(([v, t]) => `<button class="${O.data[k] === v ? 'on' : ''}" data-action="ob-unit" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`;
  // the plan these answers lead to, drawn on the body
  const picture = () => { const d = O.data, p = Object.assign({}, Store.profile, stored(d), { settings: App.settings() }); const plan = App.buildPlan(p), day = plan.days[0], n = day.exercises.filter((x) => Engine.ex(x.exId).equipment !== 'cardio').length, min = Math.round(Engine.estimateMinutes(day.exercises, p.settings, p, Engine.pace(Store.sessions)) / 5) * 5; return `${App.planPicture(plan, d.experience, 206)}<p class="cap">${[WEEK[plan.split], O.q === 'daysPerWeek' ? rate(d.daysPerWeek) : `${n} exercises in ${h(day.name)}, about ${min} min.`].filter(Boolean).join('<br>')}</p>`; };
  const rate = (n) => { const r = O.editing ? Engine.weeklyRate(Store.sessions) : null, off = Engine.planMismatch({ program: { daysPerWeek: n } }, Store.sessions); return r == null || (!off && n - r >= Engine.DEFAULTS.misfit.days) ? '' : `You train ${App.often(r)} a week now${off ? `, so ${off.better} days would fit you better` : ''}.`; }; // after a break it says nothing
  const body = (q) => {
    const d = O.data;
    if (q.kind === 'text') return `<input class="ob-text" id="ob-name" data-k="name" value="${h(d.name)}" maxlength="30" placeholder="Name" autocomplete="given-name" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="next" aria-label="Your name">`;
    if (q.kind === 'grid') return `<div class="ob-grid" role="radiogroup">${q.list.map((n) => `<button class="${isOn(q, n) ? 'on' : ''}" data-action="ob-pick" data-v="${n}" role="radio" aria-checked="${isOn(q, n)}">${n}${q.unit ? `<small>${q.unit}</small>` : ''}</button>`).join('')}</div><div class="ob-body">${picture()}</div>`;
    if (q.kind !== 'number') return `<div class="ob-list" role="${q.kind === 'one' ? 'radiogroup' : 'group'}">${q.list.map((o) => option(q, o)).join('')}</div>`;
    if (q.id === 'weight') return field('weight', 'kg', { ph: '65', dec: true, name: 'Body weight in kg' }) + (O.editing ? '' : `<p class="cap ob-ask">Weights at your gym are marked in</p>${units('units', [['lb', 'Pounds'], ['kg', 'Kilograms']])}`);
    if (q.id === 'height') return (d.tall === 'cm' ? field('cm', 'cm', { ph: '175', name: 'Height in cm' }) : `<div class="g2">${field('ft', 'ft', { ph: '5', name: 'Feet' })}${field('inch', 'in', { ph: '9', dec: true, name: 'Inches' })}</div>`) + units('tall', [['ft', 'Feet and inches'], ['cm', 'Centimetres']]);
    return q.id === 'age' ? field('age', 'years', { ph: '20', name: 'Age in years' }) : field('restingHr', 'a minute', { ph: '60', name: 'Resting heart rate' });
  };
  const empty = (q) => q.free && (q.kind === 'many' ? !O.data[q.id].length : q.id === 'height' ? height(O.data) === null : !O.data[q.id].trim());
  const nextLabel = (q) => (O.editing ? 'Done' : q === Q[Q.length - 1] ? 'Build my plan' : empty(q) ? (q.kind === 'many' ? 'None, go on' : 'Skip') : 'Next');
  const question = (q) => { const i = Q.indexOf(q); return `<div class="hd">${O.editing || i ? `<button class="ib back" data-action="ob-back" aria-label="Back">${UI.icon('back')}</button>` : '<span class="ib bare"></span>'}${O.editing ? '<span class="sp"></span>' : `<div class="ob-dots" role="img" aria-label="Question ${i + 1} of ${Q.length}">${Q.map((_, k) => `<i class="${k === i ? 'now' : k < i ? 'on' : ''}"></i>`).join('')}</div><span class="ib bare"></span>`}</div>
    <div class="ob-q"><h1>${q.title}</h1><p id="ob-say" role="status">${q.text}</p>${body(q)}</div><div class="ob-foot"><button class="btn" data-action="ob-next">${nextLabel(q)}</button></div>`; };

  // ---------- all answers at a glance (editing) ----------
  const overview = () => {
    const ch = changes(), weight = newWeight(), any = weight != null || Object.keys(ch).length, build = rebuilds();
    const row = (q) => { const v = shown(q), was = q.id === 'weight' ? weight != null : (q.id === 'height' ? 'heightCm' : q.id) in ch; return `<button class="ob-row ${was ? 'new' : ''}" data-action="ob-open" data-q="${q.id}"><b>${q.name}</b><span>${h(v) || 'Not set'}</span>${UI.icon('chev')}</button>`; };
    return `<div class="hd"><button class="ib back" data-action="ob-back" aria-label="Back">${UI.icon('back')}</button><h1>Your profile</h1></div>
      <div class="ob-all"><div class="lab">Your plan</div><div class="ob-card">${Q.filter((q) => q.plan).map(row).join('')}</div><p class="cap">${build && any ? `Saving builds a new plan${(Store.profile || {}).program ? ' in place of the days you have now' : ''}. Your workouts and notes stay.` : 'A change here builds a new plan.'}</p><div class="lab">About you</div><div class="ob-card">${Q.filter((q) => !q.plan).map(row).join('')}</div></div>
      <div class="ob-foot"><button class="btn" data-action="ob-save">${build ? (any ? 'Save and build a new plan' : 'Build my plan') : any ? 'Save' : 'Done'}</button></div>`;
  };

  // ---------- drawing ----------
  const draw = (dir) => { const q = Q.find((x) => x.id === O.q); O.at = performance.now(); if (dir) UI.changed(); keep(); UI.el('root').innerHTML = `<div class="stage ob" data-dir="${dir || ''}" data-q="${O.q || ''}">${q ? question(q) : overview()}</div>`; window.scrollTo(0, q ? 0 : O.top || 0); Fig.sync(); };
  // iOS opens the keyboard only for a focus() inside the tap itself, so this runs straight from the click
  const focus = () => { const el = UI.q('.ob input'); if (el) { el.focus({ preventScroll: true }); if (el.value) el.select(); } };
  const relabel = () => { const q = Q.find((x) => x.id === O.q), b = UI.q('.ob-foot .btn'); if (q && b) b.textContent = nextLabel(q); };
  // what is wrong takes the place of the line under the title: nothing jumps, and the keyboard cannot hide it
  const fail = (msg) => { const el = UI.el('ob-say'); if (!el) return; el.textContent = msg || Q.find((x) => x.id === O.q).text; el.classList.toggle('bad', !!msg); if (msg) { UI.haptic(true); const f = UI.q('.ob-num, .ob-text, .ob-list'); if (f && f.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) f.animate([0, -7, 6, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260); } };
  const show = (id, dir) => { clearTimeout(O.wait); O.q = id; O.was = JSON.stringify(O.data); draw(dir); };

  App.actions['ob-open'] = (b) => { O.top = window.scrollY; show(b.dataset.q, 'go'); focus(); };
  App.actions['ob-next'] = () => {
    if (performance.now() - O.at < 350) return; // the second half of a double tap must not skip a question
    const i = Q.findIndex((x) => x.id === O.q), bad = problem(Q[i]) || doubt(Q[i]); if (bad) { fail(bad); focus(); return; }
    if (O.editing) { show(null, 'back'); return; } if (i === Q.length - 1) { save(); return; } show(Q[i + 1].id, 'go'); focus();
  };
  App.actions['ob-back'] = async () => {
    if (O.q && O.editing) { // his answer stays, marked in the list; only one that cannot be used is dropped
      const q = Q.find((x) => x.id === O.q), unsure = problem(q) ? '' : doubt(q); if (unsure) { fail(unsure); focus(); return; } if (problem(q)) O.data = JSON.parse(O.was); show(null, 'back'); return;
    }
    if (O.q) { const i = Q.findIndex((x) => x.id === O.q); if (i > 0) show(Q[i - 1].id, 'back'); return; }
    if ((newWeight() != null || Object.keys(changes()).length) && !(await UI.confirm('Leave without saving?', 'Your changes are not saved yet.', 'Leave', true, 'Keep editing'))) return; leave();
  };
  App.actions['ob-pick'] = (b) => {
    const q = Q.find((x) => x.id === O.q), v = q.kind === 'grid' ? +b.dataset.v : b.dataset.v, d = O.data; UI.haptic(); fail('');
    if (q.kind === 'many') { const i = d[q.id].indexOf(v); if (i >= 0) d[q.id].splice(i, 1); else d[q.id].push(v); } else d[q.id] = v;
    UI.qa('[data-action="ob-pick"]').forEach((el) => { const on = isOn(q, q.kind === 'grid' ? +el.dataset.v : el.dataset.v); el.classList.toggle('on', on); el.setAttribute('aria-checked', on); }); keep(); relabel();
    if (q.kind === 'grid') { UI.q('.ob-body').innerHTML = picture(); Fig.paint(); }
    if (q.kind === 'one') { clearTimeout(O.wait); O.wait = setTimeout(() => { if (O.q === q.id) App.actions['ob-next'](); }, 260); } // one tap is the whole answer
  };
  App.actions['ob-unit'] = (b) => {
    const { k, v } = b.dataset, d = O.data; if (d[k] === v) return;
    if (k === 'units') { d.units = v; d.tall = v === 'lb' ? 'ft' : 'cm'; }
    else { const cm = stored(d).heightCm; if (cm > 0) { d.cm = text(cm); [d.ft, d.inch] = inches(cm).map(text); } d.tall = v; }
    draw(); focus();
  };
  document.addEventListener('mousedown', (e) => { if (e.target.closest && e.target.closest('.ob-foot, .ob-unit')) e.preventDefault(); }); // the button does not take the focus, so the keyboard stays up
  document.addEventListener('input', (e) => { const k = e.target.closest && e.target.closest('.ob') && e.target.dataset.k; if (!k || !O.data) return; O.data[k] = e.target.value; keep(); fail(''); relabel(); });
  document.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || !e.target.closest || !e.target.closest('.ob') || !e.target.matches('input')) return; e.preventDefault(); const next = e.target.dataset.k === 'ft' && UI.el('ob-inch'); if (next) next.focus(); else App.actions['ob-next'](); });

  // ---------- saving ----------
  const leave = () => { const to = O.from || { tab: 'today' }; O.data = O.start = null; clearTimeout(O.wait); App.chrome(true); App.go(to.tab, to.params); window.scrollTo(0, to.top || 0); };
  const save = () => {
    if (!O.data) return; const wrong = Q.find(problem); if (wrong) { show(wrong.id, 'back'); fail(problem(wrong)); return; }
    const old = Store.profile || {}, kg = newWeight(), a = O.editing ? changes() : Object.assign(stored(O.data), { units: O.data.units }); const profile = Object.assign({}, old, a), rebuilt = !old.program || drives(old) !== drives(profile);
    if (rebuilt) { profile.program = a.program = App.buildPlan(profile); App.planChanged(); }
    if (kg) { profile.bodyweightKg = a.bodyweightKg = kg; Store.saveBody({ id: Store.newId(), date: Engine.today(), weightKg: kg, createdAt: new Date().toISOString() }); }
    if (O.editing) { // only what changed goes out, so nothing another device saved meanwhile is overwritten
      if (Object.keys(a).length) Store.saveProfile(a);
    } else {
      Object.assign(profile, { settings: Object.assign({ restTimer: false, warmups: false, theme: 'system' }, old.settings || {}), exPrefs: old.exPrefs || {}, custom: old.custom || [], createdAt: old.createdAt || new Date().toISOString() });
      Store.setProfile(profile); try { localStorage.removeItem('ob'); } catch (e) { /* storage blocked */ }
    }
    Store.profile = profile; const first = !O.editing; leave(); // the local copy has the program already, so the first screen can draw it
    if (first) setTimeout(Fig.preload, 1200); // app.js only does this when it starts with a program
    if (first || !old.program) { UI.toast('Your plan is ready'); return; }
    if (!rebuilt) { if (Object.keys(a).length) UI.toast('Profile saved'); return; }
    const before = {}; Object.keys(a).forEach((k) => { if (k !== 'bodyweightKg') before[k] = old[k] == null ? null : old[k]; }); UI.toast('New plan ready', '', { label: 'Undo', run: () => { App.planChanged(); Store.profile = Object.assign({}, Store.profile, before); Store.saveProfile(before); App.refresh(); } });
  };
  App.actions['ob-save'] = save;
  App.swipeBack(() => O.data && !!UI.q('.ob .back'), () => App.actions['ob-back']());
})();
