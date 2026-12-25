/* Workout: one exercise at a time. The figure and its sets on top, everything the thumb needs in the dock at the bottom. */
(function () {
  const h = UI.h; const pr = () => App.profile(); const S = () => App.live.session; const units = () => App.units();
  const W = (App.screens.workout = {});
  // What is on screen, never stored. at: 'warm' or the index of an exercise; j: the set in the dock, null = the next open one; ask: the set whose reps left are being asked;
  // pad: the number pad { f, text, fresh, was }; hold: a running hold clock; news: the x.adjust worked out just now; fill: filling in a past workout waits for a weight
  const V = (W.view = {});
  const forget = () => Object.assign(V, { id: null, at: null, j: null, ask: null, pad: null, hold: null, just: null, news: null, fill: false, n: 0, over: 0, stage: 0, fit: '', dock: '' });
  forget();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // starts dim, never invisible: a phone busy with the next 3D figure must not show an empty screen meanwhile
  const move = (el, from, ms) => { if (el && el.animate && !calm.matches) el.animate([from, { transform: 'none', opacity: 1 }], { duration: ms || 220, easing: 'cubic-bezier(.2, .8, .2, 1)' }); };

  // ---------- reading the workout ----------
  const isWork = (t) => t.type !== 'warm'; const work = (x) => x.sets.filter(isWork);
  // one of the owner's own exercises can be deleted while an open workout still holds it
  const exOf = (x) => Engine.ex(x.exId) || { id: x.exId, name: x.name || 'Exercise', custom: true, equipment: 'machine', loadType: 'machine', category: 'isolation', movement: 'isolation', primary: [], secondary: [], repRange: [8, 12] };
  const isBody = (ex) => Engine.loadType(ex) === 'bodyweight';
  W.isDone = (x) => (x.cardio ? !!x.cardio.done : work(x).length > 0 && work(x).every((t) => t.done));
  const idle = (x) => !x.cardio && !x.sets.length; // older workouts keep exercises that were planned and never done
  const here = () => (typeof V.at === 'number' ? S().exercises[V.at] || null : null);
  const warmOpen = (s) => !!s.routine && !s.routine.done && !s.routine.skipped;
  const nextOpen = (s, from) => { const n = s.exercises.length; for (let k = 1; k <= n; k++) { const i = (from + k + n) % n; if (i !== from && !W.isDone(s.exercises[i]) && !idle(s.exercises[i])) return i; } return -1; };
  const cardioMin = (s) => s.exercises.reduce((a, x) => a + (x.cardio && x.cardio.done ? x.cardio.minutes || 0 : 0), 0);
  const count = (s) => s.exercises.reduce((a, x) => { if (!x.cardio) { a.all += work(x).length; a.done += work(x).filter((t) => t.done).length; } return a; }, { all: 0, done: 0 });
  const allDone = (s) => s.exercises.some(W.isDone) && s.exercises.every((x) => W.isDone(x) || idle(x));
  // the first open set after the last logged one, so warm-ups that were skipped do not come back
  const nextSet = (x) => { const last = x.sets.reduce((a, t, k) => (t.done ? k : a), -1); const j = x.sets.findIndex((t, k) => k > last && !t.done); return j >= 0 ? j : x.sets.findIndex((t) => !t.done && isWork(t)); };
  const curSet = (x) => (V.j != null && x.sets[V.j] ? V.j : W.isDone(x) ? -1 : nextSet(x));
  const lastLog = (s) => s.exercises.reduce((a, x) => x.sets.reduce((b, t) => (t.done && t.ts ? Math.max(b, Date.parse(t.ts) || 0) : b), a), 0);
  // open on what comes next: the exercise of the last set, else the first one not done
  const startAt = (s) => {
    const xs = s.exercises; let at = -1, ts = ''; xs.forEach((x, i) => x.sets.forEach((t) => { if (t.done && t.ts && t.ts > ts) { ts = t.ts; at = i; } }));
    if (at < 0 && warmOpen(s) && !(s.backdated && xs.length)) return 'warm'; if (at >= 0 && !W.isDone(xs[at])) return at;
    const n = nextOpen(s, at); return n >= 0 ? n : xs.length ? Math.max(0, at) : s.routine ? 'warm' : null;
  };
  let past = {};
  W.hist = (id) => { const s = S(); if (past.of !== Store.sessions || past.id !== s.id || past.date !== s.date) past = { of: Store.sessions, id: s.id, date: s.date, by: {} }; return past.by[id] || (past.by[id] = Engine.history(Store.sessions, id, s.id, s.backdated ? s.date : null)); };
  const asks = (ex, t) => t.done && isWork(t) && !ex.timed && !S().approx;
  // the best set of today when it beats everything before it, else -1
  const record = (x, ex) => { let best = -1, top = 0; if (!ex.timed) { const body = App.bodyweightKg(); x.sets.forEach((t, j) => { if (!t.done || !Engine.isPR(ex, t, W.hist(ex.id), body)) return; const v = Engine.e1rm(Engine.effective(ex, t.w, body), t.reps, 0) || t.reps; if (v > top + 0.01) { top = v; best = j; } }); } return best; };

  // ---------- numbers and words ----------
  // what he typed shows as typed; leftovers of a change between lb and kg are rounded to quarters like everywhere else
  const num = (kg) => { if (kg == null) return '–'; const v = Engine.toUser(kg, units()); return String(+(Engine.isUserClean(kg, units()) ? v : Math.round(v * 4) / 4).toFixed(2)); };
  const digits = (t) => t.replace(/\d/g, '<i>$&</i>'); // the display font has no equal-width digits, so clocks would jitter
  const left = (v) => (v >= 5 ? '5+' : v);
  const setName = (x, j) => (isWork(x.sets[j]) ? `set ${x.sets.slice(0, j + 1).filter(isWork).length}` : 'warm-up');
  const field = (ex) => (ex.timed ? 'sec' : 'reps');
  // "each" for exercises done with a pair of dumbbells; the library text says which ones
  const pair = (ex) => ex.equipment === 'dumbbell' && ex.id !== 'dumbbell-overhead-triceps-extension' && /dumbbells|in each|each hand/i.test([ex.setup].concat(ex.cues || []).join(' '));
  // the plates on each side, or their total when the list is wider than its place between the two keys
  const plates = (p) => { const t = UI.plateShort(p), room = innerWidth < 374 ? 10 : 14; if (!p || t.length <= room) return t; return p.belowBar ? `bar is ${p.bar} ${p.units}` : p.short > 0.01 ? `${+(p.short * 2).toFixed(2)} ${p.units} short` : `${+p.perSide.reduce((a, v) => a + v, 0).toFixed(2)} a side`; };
  const capW = (ex, w) => { const u = units(); if (ex.inverted) return `${u} of help`; if (ex.equipmentNote === 'other') return `${u}, if any`; if (isBody(ex)) return w ? `${u} added` : 'body weight'; if (ex.fixedBar) return `${u} with bar`; if (Engine.loadType(ex) === 'barbell') return w == null ? `${u} with bar` : plates(Engine.plates(w, pr())); return pair(ex) ? `${u} each` : u; };
  const bigW = (ex, w) => (isBody(ex) && ex.equipmentNote !== 'other' ? (w ? `+${num(w)}` : 'BW') : ex.equipmentNote === 'other' ? num(w || 0) : num(w));
  // a set as large text; was = its numbers before the last change, shown as "90 → 80"
  const big = (ex, t, was) => {
    const u = units(), arrow = (a, b) => `<s>${a}</s><em>→</em>${b}`; const wMoved = was && was.w != null && Math.abs(was.w - (t.w || 0)) > 1e-3;
    const n = was && !wMoved && was.reps != null && was.reps !== t.reps ? arrow(was.reps, t.reps) : ex.timed ? `${t.sec || '–'} <small>s</small>` : t.reps == null ? '–' : t.reps;
    const bare = isBody(ex) && !t.w, load = bare && !wMoved ? '' : `${wMoved ? arrow(bigW(ex, was.w), bigW(ex, t.w)) : bigW(ex, t.w)} <small>${bare ? '' : `${u}${ex.inverted ? ' help' : ''} `}${ex.timed ? '·' : '×'}</small> `;
    return load ? load + n : ex.timed ? n : `${n} <small>reps</small>`;
  };
  // an easy week is no measure, for the engine neither
  const lastSet = (ex, k) => { const H = W.hist(ex.id), p = (H.filter((q) => !q.deload).pop() || H[H.length - 1] || { sets: [] }).sets[k]; if (!p) return ''; const w = isBody(ex) ? (p.w ? `+${num(p.w)}` : '') : num(p.w); return `last ${w ? `${w} × ` : ''}${ex.timed ? `${p.sec || '?'} s` : p.reps}`; };
  // reps to keep in hand on a set. The plan counts on one less with every set, so the last one may take all he has; an easy week keeps them all.
  const spare = (x, ex, t) => { const g = x.target || {}, rir = g.rir == null ? Engine.rirFor(ex, pr()) : g.rir; return g.change === 'deload' ? rir : Math.max(0, rir - Math.max(0, work(x).indexOf(t))); };
  const aim = (x, ex) => {
    const t = x.target || {}, [lo, hi] = t.reps && t.reps[1] ? t.reps : Engine.repRangeFor(ex, pr()), side = ex.unilateral ? ' each side' : ''; const top = Math.max(hi, ...(t.plan || []).map((p) => (ex.timed ? p.sec : p.reps) || 0)); // more reps are asked for while the next weight is too big a step
    const n = lo === top ? lo : `${lo}–${top}`; if (ex.timed) return `${n} seconds${side}`; const keep = spare(x, ex, x.sets[V.ask != null ? V.ask : curSet(x)]); return `${n} reps${side} · ${keep ? `stop with ${keep} left` : 'until nothing is left'}`;
  };

  // The engine explains itself in full sentences; under the figure there is room for what happened last time and the one thing that matters now.
  // These rules reword the sentences they recognise; any other sentence is shown as it is.
  const grows = (w) => (w[0] === '+' ? `you can add ${w.slice(1)}` : /help$/.test(w) ? `it comes down to ${w}` : `it goes up to ${w}`);
  const SAY = [
    [/\s*\([^()]*left\)/g, ''], [/ assist\b/g, ' of help'], [/^At about (\d+) on set 1 it goes to (.+)\.$/, (m, n, w) => `Get ${n} reps on set 1 and ${grows(w)}.`], [/^Do that and it goes to (.+)\.$/, (m, w) => `Do that and ${grows(w)}.`],
    [/^That is good for about (\d+) at/, 'You can do about $1 at'], [/^That was (\d+ weeks) ago, so match/, '$1 ago, so match'], [/ at \+(\S+ \w+), so the weight/, ' with $1 added, so the weight'], [/the assistance comes down/, 'you get less help'], [/^Same assistance,/, 'Same help,'], [/(: | for )(\d+) × (\d+)\.$/, (m, a, n, r) => `${a}${Array(+n).fill(r).join(', ')}.`],
    [/^Last time: ((?:\d+s, )*\d+)s\.$/, (m, l) => `Last time: ${l.replace(/s/g, '')} s.`], [/^(Add about 5 seconds a set|Hold the same again), or make it harder: past (\d+)s .*$/, '$1. Past $2 s a harder version does more.'],
    [/^First time: hold for (\d+)s per set.*$/, 'First time: hold each set for $1 s and stop when your form breaks.'], [/^First time: pick an assistance you could do about (\d+) reps with,/, 'First time: pick enough help for about $1 reps,'], [/leaving about (\d+) in the tank/, 'stopping with about $1 left'],
    [/^Deload week: /, 'Easy week: '], [/leave (\d+)\+? reps in the tank/, 'stop with $1 left'], [/^Same exercises, lower dose\.$/, 'Same exercises, less of them.'],
    [/^Short sleep .*$/, 'Two bad nights cost some strength, so it is a bit lighter and you stop one rep sooner.'], [/^Very sore: .*$/, 'Very sore, so it is a bit lighter with one set fewer. Training something else is fine too.'], [/one more rep in reserve today/, 'stop one rep sooner today'],
  ];
  const spaced = (t) => t.replace(/(\d) (?=(?:lb|kg|s|reps?)\b)/g, '$1\u00a0'); // a number and its unit stay on one line
  const again = /(\S+ (?:lb|kg)(?: of help)?) × ([\d, ]+), \1 × /; // "85 lb × 9, 85 lb × 6" reads better as "85 lb × 9, 6"
  // plan: the sets this is about, to tell a goal for one of the next workouts from one that is far away
  const say = (t, plan) => {
    while (again.test(t)) t = t.replace(again, '$1 × $2, '); const big = /^The next step \((\+?)(.+?)\) is .* around (\d+) on set 1\.$/.exec(t);
    if (big) t = plan && plan[0] && +big[3] - plan[0].reps > 7 ? `${big[1] + big[2]} is a big step, so add reps first.` : `Get ${big[3]} reps on set 1 and ${grows(big[1] + big[2])}.`;
    const out = SAY.reduce((s, [re, to]) => s.replace(re, to), t); return spaced(plan && plan[0] && plan[0].w ? out.replace('you can add ', 'it goes up to +') : out); // with weight on him already the new number is the total, not what comes on top
  };
  const sentences = (list, plan) => (list || []).flatMap((t) => t.replace(/([.!?])\s+(?=[A-Z0-9+])/g, '$1\n').split('\n')).map((t) => say(t, plan));
  const TELLS = [/^Easy week/, /^No progress/, /goes up|comes down|you can add|less help|big step/, /too heavy|too little|lighter with|match it|Add about|Hold the same|Same weight today|Build up/, /^A harder version/];
  const story = (rationale, plan, tired) => {
    const all = sentences(rationale, plan), said = all.find((t) => /^Last time/.test(t)), rest = all.filter((t) => !/^Last time/.test(t)); let main = '';
    const eased = rest.findIndex((t) => /^So today|^The weight stays/.test(t));
    if (eased > 0) main = `${tired ? 'You feel run down' : rest[eased - 1].replace(/^The exact numbers.*/, rest[eased - 2] || '').split(':')[0].replace(/\.$/, '')}, ${/^So/.test(rest[eased]) ? rest[eased].replace(/^So today: (.*)\.$/, 'so $1 today.') : 'so stop each set one rep sooner today.'}`;
    if (!main) for (const re of TELLS) { const i = rest.findIndex((t) => re.test(t)); if (i >= 0) { main = rest[i]; if (/^No progress/.test(main)) main += ' An easy week or a swap may help.'; break; } }
    if (!main) main = (rest[0] || '').replace(/^First time: (.)/, (m, c) => c.toUpperCase()); if (plan && plan.length) main = main.replace(/^Do that and/, `Do ${plan.map((p) => p.reps).join(', ')} and`);
    const before = said ? said.replace(/^Last time:/, 'Last time') : ''; main = main.replace(' (every set was easy)', '').replace(/ to reach \d+\sreps, so start at (.+) for ([\d, ]+)\.$/, ', so start at $1: $2.'); return { last: (before + main).length > 118 ? '' : before, main, all };
  };
  App.reasons = story; // for other screens: App.reasons(rec.rationale, rec.plan).main is the one sentence that matters
  // what the last set changed; for new reps the numbers themselves are the clearest. Numbers he typed himself are not the app's advice, so with nothing else open there is nothing to say.
  const told = (x, ex) => {
    const a = x.adjust, sets = work(x), todo = sets.filter((t) => !t.done), open = todo.filter((t) => !t.typed); if (!a || !open.length) return ''; if (a.kind === 'plan') return spaced(`After set ${a.after + 1} it is ${App.fmtSets(ex, open)} again, as planned.`);
    if (a.kind === 'reps') return spaced(`${open[0] === todo[0] ? 'Next' : open.length > 1 ? 'Then' : `Set ${sets.indexOf(open[0]) + 1}`}: ${App.fmtSets(ex, open)}, based on set ${a.after + 1}.`);
    const lo = ((x.target || {}).reps || [])[0], note = open.some((t) => t.reps < lo) ? a.note.replace(/ to stay in the \S+ range/, '') : a.note.replace(/ in the (\d+)–\1 range/, ' at $1 reps'); // still short of the range after the largest step down; a range can be one number
    return spaced(note.replace(/\b(goe?s?) (?:up )?to\b/, `$1 ${(a.kind === 'lighter') === !ex.inverted ? 'down' : 'up'} to`));
  };
  // the owner's own words about an exercise: the note kept for every time, and what he wrote last time
  const lastNote = (id) => { const s = S(); for (const q of Store.sessions) { if (q.id === s.id || q.status !== 'done' || (s.backdated && q.date > s.date)) continue; const x = (q.exercises || []).find((e) => e.exId === id && !/^From /.test(e.note || '')); if (x) return x.note ? { date: q.date, text: x.note.trim() } : null; } return null; };
  const shortDay = (ymd) => UI.fmtDate(ymd, { day: 'numeric', month: 'short' });

  // ---------- planning the sets still to do ----------
  // Every rated set can change the ones still open. x.adjust says what moved and why until the next set is logged.
  W.replan = (x, ex, set) => {
    delete x.adjust; const sets = work(x), i = sets.indexOf(set); if (i < 0 || !x.target || S().approx) return;
    // a new exercise may jump further, but only on what its first set showed
    const target = Object.assign({}, x.target, { isNew: !!x.target.isNew && sets.findIndex((t) => t.done) === i });
    const r = Engine.replan({ ex, sets, i, target, profile: pr(), hist: W.hist(ex.id), bodyKg: App.bodyweightKg(), locked: (k) => !!sets[k].typed }); if (!r) return;
    const was = r.changes.map((c) => ({ i: c.i, w: sets[c.i].w == null ? null : sets[c.i].w, reps: sets[c.i].reps == null ? null : sets[c.i].reps }));
    r.changes.forEach((c) => { sets[c.i].w = c.w; sets[c.i].reps = c.reps; }); V.news = x.adjust = { after: i, kind: r.kind, note: r.note, was };
  };
  // Open sets start again from the plan, then follow what was logged: editing or taking back a set leaves nothing stale. The latest set decides alone about the ones after it. Sets the owner typed into stay.
  const refit = (x, ex) => {
    if (x.cardio) return; const g = x.target || {}, sets = work(x), plan = g.plan || [], rough = S().approx, carry = rough || ex.timed, old = x.adjust, seen = sets.map((t, i) => (t.done ? null : { i, w: t.w == null ? null : t.w, reps: t.reps == null ? null : t.reps })); delete x.adjust;
    const asPlanned = (from) => { if (plan.length) sets.forEach((t, k) => { if (k < from || t.done || t.typed) return; const p = plan[Math.min(k, plan.length - 1)]; ['w', 'reps', 'sec'].forEach((f) => { t[f] = p[f] == null ? null : p[f]; }); }); };
    asPlanned(0); sets.forEach((t, i) => {
      if (!t.done) return; asPlanned(i + 1); sets.forEach((q, k) => {
        if (q.done || q.typed) return; if (q.w == null || (carry && k > i)) q.w = t.w;
        if (g.isNew && k > i) { if (rough && t.reps) q.reps = t.reps; if (ex.timed && t.sec > (q.sec || 0)) q.sec = t.sec; } // the reps and seconds of a first plan are only a placeholder
      }); W.replan(x, ex, t);
    });
    const moved = (b) => b && (Math.abs((b.w || 0) - (sets[b.i].w || 0)) > 1e-3 || b.reps !== sets[b.i].reps);
    if (!x.adjust) { const last = sets.reduce((a, t, i) => (t.done ? i : a), -1), back = seen.filter(moved); if (old && last > old.after && back.length) V.news = x.adjust = { after: last, kind: 'plan', note: '', was: back }; return; } // a set as planned takes back what an earlier one had changed: that is told too
    // "90 → 80" starts from what was on the screen, or from before this set when he corrects the same one again; the steps in between stay hidden
    const from = old && old.after === x.adjust.after ? old.was || [] : []; x.adjust.was = seen.map((b, i) => b && (from.find((c) => c.i === i) || b)).filter(moved);
  };
  const hint = (x, ex) => { const t = x.target; if (!t || !t.isNew || x.sets.some((q) => q.done || q.w != null)) return null; const tip = Engine.startHint(ex, Store.sessions, pr()), bar = Engine.barKg(ex, pr()); if (tip && S().deload) tip.w = Math.max(bar, Engine.roundLoad(tip.w * Engine.DEFAULTS.deloadLoadFactor, Engine.incrementUser(ex, pr()), units(), bar)); return tip; };
  // what this exercise will ask for next time if the workout ended now
  let nextMemo = {};
  const nextTime = (x, ex) => {
    const s = S(), did = work(x).filter((t) => t.done); const key = JSON.stringify([s.id, ex.id, did]); if (nextMemo.key === key && nextMemo.by === Store.profile) return nextMemo.rec;
    const rec = App.recommendNext(ex, { sessions: [Object.assign({}, s, { status: 'done' })].concat(Store.sessions.filter((q) => q.id !== s.id)) }); nextMemo = { key, rec, by: Store.profile }; return rec;
  };

  // ---------- frame ----------
  const put = (id, html) => { const el = typeof id === 'string' ? UI.el(id) : id; if (!el || el._html === html) return false; el._html = html; el.innerHTML = html; return true; };
  // replaces only the children whose html changed, so a row keeps its element and its transitions while its neighbours change
  const keyed = (id, list) => { const box = UI.el(id); while (box.children.length > list.length) box.lastElementChild.remove(); list.forEach(([cls, html], k) => { const el = box.children[k] || box.appendChild(document.createElement('div')); if (el.className !== cls) el.className = cls; if (el._html !== html) { el._html = html; el.innerHTML = html; } }); };
  // times of sets whose question he let go, so it is not asked again; the last one also after a restart of the app
  const passed = new Set(); const letGo = (ts) => { passed.add(ts); try { localStorage.setItem('asked', ts); } catch (e) { /* storage blocked */ } }; const wasAsked = (ts) => { try { return passed.has(ts) || localStorage.getItem('asked') === ts; } catch (e) { return passed.has(ts); } };
  const begin = (s) => {
    forget(); V.id = s.id; s.exercises = s.exercises || []; s.exercises.forEach((x) => { x.sets = x.sets || []; });
    if (s.routine && s.routine.holdSec) s.exercises = s.exercises.filter((x) => x.note !== `From ${s.routine.name}`); // in a reopened workout the hold belongs to the warm-up page; finishing puts it back
    V.at = startAt(s); let i = -1, j = -1, ts = ''; s.exercises.forEach((x, a) => x.sets.forEach((t, b) => { if (t.done && t.ts > ts) { ts = t.ts; i = a; j = b; } }));
    const t = i >= 0 && s.exercises[i].sets[j]; if (t && t.rir == null && asks(exOf(s.exercises[i]), t) && !wasAsked(ts) && Date.now() - Date.parse(ts) < 3 * 6e4) { V.at = i; V.ask = j; } // the phone closed the app before he could say how many were left
  };
  W.render = () => {
    const s = S(); if (!s) return `<header class="stage"><div class="hd"><h1>No workout open</h1></div></header><div class="empty"><p>Start one from Today.</p><button class="btn" data-action="go-today" style="margin-top:16px">Back to Today</button></div>`;
    if (V.id !== s.id) begin(s); V.dock = ''; V.fit = '';
    return `<div class="wk" id="wk"><header class="stage wk-stage" id="wk-stage">
      <div class="wk-top"><button class="ib bare" data-action="wk-min" aria-label="Back to Today, the workout keeps running">${UI.icon('chevd')}</button><button class="wk-title" data-action="wk-title"><b id="wk-name"></b><span class="mini" id="wk-sub"></span></button><button class="wk-fin" data-action="wk-finish" id="wk-fin"><span>Finish</span></button></div>
      <div class="wk-line"><div class="wk-strip" id="wk-strip"></div><button class="wk-tile add" data-action="wk-add" aria-label="Add exercises">${UI.icon('plus')}</button></div><div class="wk-glow" id="wk-glow"></div><div id="wk-figure"></div><div class="shade"></div>
      <button class="chip wk-how" data-action="wk-how">How to</button><div class="wk-what" id="wk-what"></div><div class="wk-page" id="wk-page"></div></header>
      <div class="wk-list" id="wk-list"><div id="wk-in"><div id="wk-why"></div><div id="wk-rows"></div><div id="wk-after"></div></div></div>
      <div class="wk-dock" id="wk-dock"><div class="wk-prog" id="wk-prog"><i></i></div><div class="wk-d" id="wk-d"></div></div></div>`;
  };

  const pictureOf = (s) => (V.at === 'warm' ? App.routines.figure(s, V.hold) : here() ? exOf(here()) : { id: 'none', name: 'Figure', custom: true });
  const later = (fn) => { if (document.hidden) fn(); else requestAnimationFrame(() => setTimeout(fn, 0)); }; // after the next paint: loading a figure takes a moment, and a tap must show at once
  const figure = (ex) => {
    const box = UI.el('wk-figure'), slot = UI.q('.fig-slot', box); if (slot && slot.dataset.fig === ex.id) return; if (!slot) { box.innerHTML = Fig.slot(ex, 'wk-fig'); Fig.sync(); return; }
    // the same slot serves every exercise, so the canvas never leaves the page and never blinks
    const tmp = document.createElement('div'); tmp.innerHTML = Fig.slot(ex, ''); const fresh = tmp.firstElementChild, old = UI.q('.poster', slot), pic = UI.q('.poster', fresh);
    if (old) old.remove(); if (pic) slot.prepend(pic); slot.dataset.fig = ex.id; slot.setAttribute('aria-label', fresh.getAttribute('aria-label')); slot.style.opacity = 0; later(() => { slot.style.opacity = ''; Fig.sync(); move(slot, { opacity: .2, transform: 'translateY(8px) scale(.97)' }, 320); });
  };

  const tile = (cls, at, label, pic) => `<button class="wk-tile ${cls}" data-action="wk-jump" data-at="${at}" aria-label="${h(label)}">${pic}<i class="bar"><i></i></i><i class="ok">${UI.icon('check')}</i></button>`;
  const strip = (s, centre) => {
    const el = UI.el('wk-strip'), xs = s.exercises; const key = `${s.routine ? s.routine.id || 'r' : ''}|${xs.map((x) => x.exId).join()}`;
    if (el._key !== key) { const had = el._key ? UI.qa('.wk-tile', el).length : 1e3; el.innerHTML = `${s.routine ? tile('', 'warm', s.routine.name, Fig.thumb(App.routines.figure(s), 's44')) : ''}${xs.map((x, i) => tile(i + (s.routine ? 1 : 0) >= had ? 'new' : '', i, exOf(x).name, Fig.thumb(exOf(x), 's44'))).join('')}`; el._key = key; Fig.paint(el); }
    UI.qa('[data-at]', el).forEach((b) => {
      const warm = b.dataset.at === 'warm', x = warm ? null : xs[+b.dataset.at], on = String(V.at) === b.dataset.at; const n = x && !x.cardio ? work(x) : [], d = n.filter((t) => t.done).length; const done = warm ? !!s.routine.done : W.isDone(x);
      b.classList.toggle('cur', on); b.classList.toggle('done', done); b.classList.toggle('off', warm && !!s.routine.skipped); b.classList.toggle('part', !done && d > 0); b.style.setProperty('--p', n.length ? d / n.length : 0); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      if (x) b.setAttribute('aria-label', `${exOf(x).name}, ${x.cardio ? (done ? 'done' : 'not done') : `${d} of ${n.length} sets done`}`);
    });
    if (centre) { const b = UI.q('.cur', el); if (b) el.scrollTo({ left: b.offsetLeft - (el.clientWidth - 44) / 2, behavior: centre === 'now' || calm.matches ? 'auto' : 'smooth' }); }
  };

  const elapsed = (s) => { if (s.backdated) return UI.fmtDate(s.date, { weekday: 'short', day: 'numeric', month: 'short' }); const sec = Math.max(0, (Date.now() - Date.parse(s.startedAt)) / 1000); return sec > 6 * 3600 ? `since ${UI.fmtDate(s.date, { weekday: 'long' })}` : sec >= 3600 ? `${Math.floor(sec / 3600)}:${UI.clock(sec % 3600).padStart(5, '0')}` : UI.clock(sec); };

  // ---------- sets ----------
  const rowOf = (x, ex, t, j, cur, rec) => {
    const k = x.sets.slice(0, j).filter(isWork).length, warm = !isWork(t); const was = x.adjust && !t.done && !warm && !t.typed ? (x.adjust.was || []).find((c) => c.i === k) : null;
    const right = V.ask === j ? 'just now' : t.done ? `${rec === j ? `<b class="t-gold">record</b>${t.rir != null ? ' · ' : ''}` : ''}${t.rir != null ? `${left(t.rir)} left` : ''}` : warm ? 'warm-up' : lastSet(ex, k);
    return [`wk-set${t.done ? ' done' : ''}${cur ? ' now' : ''}${warm ? ' warm' : ''}${V.just === j ? ' just' : ''}${was ? ` moved${V.news === x.adjust ? ' news' : ''}` : ''}`,
      `<button class="wk-load" data-action="wk-load" data-j="${j}" aria-label="${h(`${setName(x, j)}, ${App.fmtSet(ex, t)}${t.done ? ', done' : ''}. Edit`)}"><span class="n">${warm ? 'W' : k + 1}</span><span class="wk-v">${big(ex, t, was)}</span><span class="p">${right}</span></button><button class="wk-check" data-action="wk-check" data-j="${j}" aria-pressed="${!!t.done}" aria-label="${t.done ? 'Take back' : 'Log'} ${setName(x, j)}"><i>${UI.icon('check')}</i></button>`];
  };
  // his notes on an exercise, as [label, text]: the one kept for every time, and what he wrote last time
  const notesOf = (ex) => { const keep = (Store.exPref(ex.id).note || '').trim(), old = lastNote(ex.id); return [keep ? ['Note', keep] : null, old && old.text !== keep ? [shortDay(old.date), old.text] : null].filter(Boolean); };
  const why = (x, ex) => {
    if (W.isDone(x)) return ''; if (V.fill && V.ask == null) return `<div class="wk-tip"><span class="sp"><b>Which weight did you use?</b>${lacking(S()).length > 1 ? ` ${lacking(S()).length} exercises need one.` : ''}</span><button class="btn sm q" data-action="wk-fill-out">Not done</button></div>`;
    const s = S(), tip = hint(x, ex), notes = notesOf(ex).map(([l, t]) => `<span class="wk-note"><b>${h(l)}:</b> ${h(t)}</span>`).join(''); const block = (act, line) => (line || notes ? `<button class="wk-why" data-action="${act}">${line ? `<span class="r">${line}</span>` : ''}${notes}</button>` : '');
    if (s.backdated) return `<button class="wk-mem" role="switch" aria-checked="${!s.approx}" data-action="wk-approx"><span class="sp"><b>I remember the details</b><span class="cap">${s.approx ? 'Off: rough numbers are fine.' : 'On: the app asks how many reps you had left.'}</span></span><i class="toggle"></i></button>${block('wk-note', '')}`;
    if (told(x, ex)) return block('wk-why', `${UI.icon(ex.inverted || /reps|plan/.test(x.adjust.kind) ? 'repeat' : x.adjust.kind === 'lighter' ? 'down' : 'up')}<span class="new">${h(told(x, ex))}</span>`);
    if (tip) return `<div class="wk-tip"><span class="sp">First time. Try about <b>${h(App.fmtW(tip.w))}</b>, from your ${h(tip.from)}.</span><button class="btn sm" data-action="wk-hint">Use ${h(App.fmtW(tip.w))}</button></div>${block('wk-note', '')}`;
    const t = x.target || {}, plan = t.plan || [], q = story(t.rationale, plan, s.readiness && Engine.readinessAdjust(s.readiness).loadFactor < 1), did = work(x).map((k, i) => [k, plan[Math.min(i, plan.length - 1)] || {}]).filter(([k]) => k.done);
    // a goal that today's sets have settled, or that belongs to another weight, is not shown any longer
    if (did.some(([k, p]) => p.w != null && Math.abs((k.w || 0) - p.w) > 1e-3) || (did.length && /on set 1 /.test(q.main)) || (/^Get \d+ on every set/.test(q.main) && did.some(([k]) => (k.reps || 0) < parseInt(q.main.slice(4), 10))) || (/^Do /.test(q.main) && did.some(([k, p]) => (k.reps || 0) < (p.reps || 0)))) q.main = '';
    return block('wk-why', q.main || q.last ? `<span${q.last && q.main.length < 53 ? ' class="two"' : ''}>${h(q.last)}${q.main ? ` <b>${h(q.main)}</b>` : ''}</span>` : ''); // .two: a short goal gets a line of its own
  };
  const tools = (x, ex) => `<div class="wk-tools">${x.cardio ? '' : '<button class="chip" data-action="wk-add-set">+ Set</button>'}<button class="chip${x.note ? ' has' : ''}" data-action="wk-note">Note</button><button class="chip" data-action="wk-swap">Swap</button><button class="chip" data-action="wk-more" aria-label="More for ${h(ex.name)}">${UI.icon('more')}</button></div>`;
  const after = (x, ex) => {
    if (!W.isDone(x) || x.cardio || V.ask != null) return tools(x, ex); const rec = nextTime(x, ex), first = rec.plan[0]; const q = story(rec.rationale, rec.plan);
    return `<div class="wk-next"><span class="sp"><span class="cap">Next time</span><span class="wk-v ${rec.change === 'up' ? 'up' : ''}">${big(ex, { w: first.w, reps: first.reps, sec: first.sec })}${rec.change === 'up' ? UI.icon('up') : ''}</span></span><span class="cap r">${h(q.main)}</span></div>${tools(x, ex)}`;
  };

  // ---------- cardio ----------
  const CARDIO = { minutes: ['Minutes', 1, 1, 600], speedKmh: ['Speed', 0.5, 0.5, 60, 'km/h'], incline: ['Incline', 1, 0, 40, '%'], distanceKm: ['Distance', 0.5, 0.1, 400, 'km'], avgHr: ['Heart rate', 5, 40, 230, 'bpm'] };
  const zones = () => Engine.hrZones(pr().age, pr().restingHr);
  W.cardioCalc = (c) => {
    c.mets = Engine.cardioMets({ mode: c.mode, speedKmh: c.speedKmh, incline: c.incline, running: c.running, intensity: c.intensity }); c.kcal = Engine.cardioKcal({ mets: c.mets, minutes: c.minutes, weightKg: App.bodyweightKg() });
    if (c.mode === 'treadmill' && c.mets != null) c.intensity = Engine.metsIntensity(c.mets); return c;
  };
  const cardioText = (c) => { const effort = { light: 'Easy', moderate: 'Moderate', vigorous: 'Hard' }[c.intensity] || 'Moderate'; if (!c.mets) return '<span class="cap">Set the speed to see an estimate.</span>'; return c.kcal ? `<span class="wk-v">${c.kcal} <small>kcal</small></span><span class="cap">${effort} effort, an estimate</span>` : `<span class="cap">${effort} effort. Add your body weight to see calories.</span>`; };
  const cardioRows = (x) => {
    const c = x.cardio, tread = c.mode === 'treadmill', z = zones(); const fields = tread ? ['minutes', 'speedKmh', 'incline', 'distanceKm', 'avgHr'] : ['minutes', 'distanceKm', 'avgHr'];
    const line = (f) => { const [label, , , , unit] = CARDIO[f]; return ['wk-cf', `<span class="sp"><b>${label}</b>${f === 'avgHr' && z ? `<span class="cap">Moderate is ${z.moderate[0]}–${z.moderate[1]}</span>` : f === 'distanceKm' ? '<span class="cap">Optional</span>' : ''}</span><span class="wk-mini" data-of="${f}"><button class="wk-key" data-step="-1" data-f="${f}" aria-label="Less ${label.toLowerCase()}">${UI.icon('minus')}</button><button class="wk-val" data-action="wk-pad" data-f="${f}" aria-label="${label}, type a number"><b id="wk-v-${f}"></b>${unit ? `<span>${unit}</span>` : ''}</button><button class="wk-key" data-step="1" data-f="${f}" aria-label="More ${label.toLowerCase()}">${UI.icon('plus')}</button></span>`]; };
    const rows = fields.map(line); if (!tread) rows.splice(1, 0, ['wk-cf', `<span class="sp"><b>Effort</b></span><span class="seg">${[['moderate', 'Can talk'], ['vigorous', 'Few words']].map(([v, l]) => `<button class="${c.intensity === v ? 'on' : ''}" data-action="wk-effort" data-v="${v}" aria-pressed="${c.intensity === v}">${l}</button>`).join('')}</span>`]); return rows;
  };

  const cardioFill = (c) => UI.qa('#wk-rows .wk-mini').forEach((el) => { const f = el.dataset.of; el.classList.toggle('on', !!V.pad && V.pad.f === f); put(`wk-v-${f}`, typed(f) || String(c[f] == null ? '–' : c[f])); });

  // ---------- dock ----------
  const typed = (f) => (V.pad && V.pad.f === f ? (V.pad.fresh && V.pad.text ? `<mark>${h(V.pad.text)}</mark>` : `${h(V.pad.text)}<u></u>`) : '');
  const stepper = (f, label) => `<div class="wk-step" data-of="${f}" role="group" aria-label="${label}"><button class="wk-key" data-step="-1" data-f="${f}" aria-label="Less ${label}">${UI.icon('minus')}</button><button class="wk-val" data-action="wk-pad" data-f="${f}"><b id="wk-v-${f}"></b><span id="wk-c-${f}"></span></button><button class="wk-key" data-step="1" data-f="${f}" aria-label="More ${label}">${UI.icon('plus')}</button></div>`;
  const PAD = ['1', '2', '3', 'del', '4', '5', '6', 'go', '7', '8', '9', '.', '0'];
  const pad = () => `<div class="wk-pad"><button class="k-log" data-action="wk-log" id="wk-key-log"></button>${PAD.map((k) => `<button class="k-${k === '.' ? 'dot' : k}" data-key="${k}" ${k === 'del' ? 'aria-label="Delete"' : ''}>${k === 'del' ? '<svg viewBox="0 0 24 24"><path d="M9 6h11v12H9l-6-6zM12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>' : k === 'go' ? '' : k}</button>`).join('')}</div>`; const WHOLE = ['reps', 'sec', 'minutes', 'avgHr'];
  const restBox = () => (S().backdated ? (W.isDone(here()) ? '' : '<button class="wk-rest fill" data-action="wk-fill">Fill as planned</button>') : '<button class="wk-rest" id="wk-rest" data-action="wk-rest"><b id="wk-rest-t"></b><span id="wk-rest-c"></span></button>');
  const modeOf = (s, x) => {
    if (V.hold) return 'hold'; if (V.at === 'warm') return warmOpen(s) ? 'warm' : s.exercises.length ? 'next' : 'empty'; if (!x) return 'empty';
    if (x.cardio) return V.pad ? 'pad' : x.cardio.done ? 'next' : 'cardio'; if (V.ask != null && x.sets[V.ask] && x.sets[V.ask].done) return 'ask'; const j = curSet(x); return j < 0 ? (x.sets.length ? 'next' : 'none') : V.pad ? 'pad' : 'set';
  };
  const dockHtml = (mode, s, x, ex) => {
    if (mode === 'warm') return App.routines.dock(s);
    if (mode === 'empty') return `<button class="btn" data-action="wk-add">${UI.icon('plus')} Add exercises</button>`;
    if (mode === 'none') return `<button class="btn" data-action="wk-add-set">${UI.icon('plus')} Add a set</button>`;
    if (mode === 'hold') return `<div class="wk-hold"><b id="wk-hold-t"></b><span class="cap" id="wk-hold-c"></span></div><button class="btn q" data-action="wk-stop" id="wk-stop"></button>`;
    if (mode === 'ask') { const t = x.sets[V.ask], want = Math.min(5, spare(x, ex, t)); return `<div class="wk-q"><h2>How many more could you do?</h2><button data-action="wk-skip">${t.rir == null ? 'Skip' : 'Keep'}</button></div><div class="wk-left">${[0, 1, 2, 3, 4, 5].map((v) => `<button class="${t.rir === v ? 'on' : v === want ? 'aim' : ''}" data-action="wk-rir" data-v="${v}" aria-pressed="${t.rir === v}" aria-label="${v === 5 ? '5 or more' : v} reps left">${left(v)}</button>`).join('')}</div><div class="wk-ends"><span>Nothing left</span><span>Aim for ${left(want)}</span><span>Easy</span></div>`; }
    if (mode === 'cardio') return `<div class="wk-est" id="wk-est"></div><button class="btn" data-action="wk-cardio-log" id="wk-log"></button>`;
    if (mode === 'next') {
      const i = nextOpen(s, typeof V.at === 'number' ? V.at : -1), c = count(s), ask = i < 0 && App.routines.missed(s), min = cardioMin(s);
      if (ask) return `<div class="wk-up">${Fig.thumb(App.routines.figure(s), 's56')}<span class="sp"><b>${h(ask.title)}</b><span class="cap">${h(ask.sub)}</span></span></div><div class="wk-main"><button class="btn q" data-action="rt-no">No</button><button class="btn" data-action="rt-yes">Yes, count it</button></div>`;
      if (i < 0) return `<div class="wk-up"><span class="wk-all">${UI.icon('check')}</span><span class="sp"><b>That was everything</b><span class="cap">${c.done ? `${c.done} set${c.done === 1 ? '' : 's'} done${s.backdated ? '' : ` in ${UI.fmtDur(Math.max(1, Math.round((Date.now() - Date.parse(s.startedAt)) / 6e4)))}`}` : min ? `${UI.fmtDur(min)} of cardio done` : 'Warm-up done'}</span></span></div><button class="btn" data-action="wk-finish">Finish workout</button>`;
      const n = s.exercises[i], e = exOf(n), t = n.cardio ? null : n.sets[Math.max(0, nextSet(n))]; const does = n.cardio ? `${n.cardio.minutes} min` : !t ? '' : t.w == null && !isBody(e) && !e.timed ? 'first time' : App.fmtSet(e, t);
      return `<div class="wk-up">${Fig.thumb(e, 's56')}<span class="sp"><span class="cap">Up next${does ? ` · ${h(does)}` : ''}</span><b>${h(e.name)}</b></span></div><div class="wk-main">${s.backdated || !lastLog(s) ? '' : restBox()}<button class="btn" data-action="wk-jump" data-at="${i}">${s.backdated ? 'Next' : 'Start'}</button></div>`;
    }
    const f = field(ex), t = x.cardio ? null : x.sets[curSet(x)]; if (x.cardio) return `<div class="wk-now cap" id="wk-now"></div>${pad()}`;
    const showW = !(ex.timed && isBody(ex) && !ex.loadable && ex.equipmentNote !== 'other' && !t.w);
    const boxes = `<div class="wk-two${showW ? '' : ' one'}">${showW ? stepper('w', 'weight') : ''}${stepper(f, ex.timed ? 'seconds' : 'reps')}</div>`;
    if (mode === 'pad') return boxes + pad();
    return `${boxes}<div class="wk-main">${t.done && asks(ex, t) ? `<button class="wk-rest" data-action="wk-ask"><b>${t.rir == null ? '?' : left(t.rir)}</b><span>${t.rir == null ? 'reps left' : 'left · change'}</span></button>` : restBox()}<button class="btn" data-action="wk-log" id="wk-log"></button></div>`;
  };
  const dock = (mode, s, x, ex) => {
    const j = x && !x.cardio && (mode === 'set' || mode === 'pad') ? curSet(x) : null, t = j == null ? null : x.sets[j]; const key = [mode, V.at, mode === 'ask' ? V.ask : j, t ? !!t.done : '', t ? t.rir : '', x && x.exId, x && mode === 'set' ? W.isDone(x) : '', mode === 'next' || mode === 'warm' ? JSON.stringify([s.exercises.length, s.exercises.map(W.isDone), s.routine]) : ''].join('|');
    if (V.dock !== key) {
      const [m0, a0, j0] = V.dock.split('|'), [m1, a1, j1] = key.split('|'), el = UI.el('wk-d'), first = !V.dock; el.innerHTML = dockHtml(mode, s, x, ex); el.className = `wk-d m-${mode}`; if (mode === 'next') Fig.paint(el); V.dock = key; V.rest = '';
      if (!first && !UI.sheetOpen() && (m0 !== m1 || a0 !== a1 || j0 !== j1)) UI.changed(); // the second half of a double tap must not land on what just took the button's place
      if (!first && m0 === 'set' && m1 === 'set' && a0 !== a1) UI.qa('.wk-val', el).forEach((v) => move(v, { transform: 'translateY(6px)', opacity: 0 }, 200)); // same buttons for another exercise: they stay put under the thumb
      else if (!first && (m0 !== m1 || a0 !== a1 || (m1 === 'ask' && j0 !== j1))) move(el, m1 === 'pad' ? { transform: 'translateY(60px)', opacity: .4 } : { transform: 'translateX(10px)', opacity: .3 }, 180);
    }
    if (mode === 'pad') { const fld = V.pad.f, k = (n) => UI.q(`[data-key="${n}"]`, UI.el('wk-d')); k('.').disabled = WHOLE.includes(fld); put(k('go'), fld === 'w' ? 'Next' : 'Done'); if (x.cardio) put('wk-now', CARDIO[fld][0]);
      const log = !!t && !t.done && fld === 'reps', box = k('go').parentNode; if (box.classList.contains('log') !== log) { box.classList.toggle('log', log); UI.changed(); } if (log) put('wk-key-log', `Log ${setName(x, j)}`); } // with the reps typed the set can be logged from the pad; a quick double tap on Next must not do it
    if (mode === 'cardio') { put('wk-est', cardioText(x.cardio)); UI.el('wk-log').textContent = x.cardio.minutes ? `Log ${x.cardio.minutes} min` : 'Log it'; }
    if (!t) return; const f = field(ex), show = (k, v, c) => { put(`wk-v-${k}`, typed(k) || v); const cap = UI.el(`wk-c-${k}`), val = UI.el(`wk-v-${k}`); if (cap) cap.textContent = c; if (val) { const box = val.closest('.wk-step'); val.dataset.len = Math.min(7, val.textContent.length); box.classList.toggle('on', !!V.pad && V.pad.f === k); } };
    show('w', bigW(ex, t.w), capW(ex, t.w)); show(f, t[f] == null ? '–' : t[f], ex.timed ? 'seconds' : `reps${ex.unilateral ? ' each side' : ''}`); const minus = UI.q('.wk-step[data-of="w"] [data-step="-1"]'); if (minus) minus.disabled = t.w == null || t.w <= 0;
    const log = UI.el('wk-log'); if (log) log.textContent = t.done ? 'Done' : `${ex.timed && !s.backdated ? 'Start' : 'Log'} ${setName(x, j)}`;
  };

  // The figure takes the room the sets leave. The room for the finished state is kept free from the start, so nothing jumps while he trains; long lists scroll.
  const fit = () => {
    const el = UI.el('wk'), d = UI.el('wk-dock').offsetHeight, H = el.clientHeight, x = here(); el.style.setProperty('--dock', `${d}px`); if (el.dataset.at !== 'ex') return;
    const top = UI.el('wk-strip').getBoundingClientRect().bottom - el.getBoundingClientRect().top, show = (v) => el.style.setProperty('--stage-h', `${v}px`);
    if (V.pad) { const low = Math.min(V.stage, Math.max(top + 56, H - d - (V.fill ? 118 : 62))); el.classList.toggle('low', low < top + 92); show(low); return; } el.classList.remove('low'); // on a short phone the set being typed stays in sight, under one line of name, and with it the question which weight it was
    const key = [V.at, x.exId, x.sets.length, H, el.clientWidth].join('|'), room = H - d - 6 - Math.max(UI.el('wk-in').offsetHeight, x.cardio ? 0 : x.sets.length * 52 + 118);
    if (V.fit !== key || (room <= V.stage - 6 && V.ask == null)) { V.fit = key; const least = Math.min(288, Math.max(top + 116, H * 0.34)); V.stage = H < 520 ? top + 56 : Math.round(Math.max(least, Math.min(Math.max(392, H * 0.46), room))); el.classList.toggle('beside', V.stage < 320); }
    show(V.stage);
  };
  const reveal = (smooth) => { const list = UI.el('wk-list'), row = UI.q('.wk-set.now, .wk-mini.on', list) || UI.q('.wk-next', list); if (!row) return; const a = row.getBoundingClientRect(), b = list.getBoundingClientRect(), end = UI.el('wk-dock').getBoundingClientRect().top; const by = a.bottom > end - 8 ? a.bottom - end + 10 : a.top < b.top + 6 ? a.top - b.top - 10 : 0; if (by) list.scrollBy({ top: by, behavior: smooth && !calm.matches ? 'smooth' : 'auto' }); };

  // o.swap: another exercise comes in, from the right (1) or the left (-1)
  W.draw = (o) => {
    const s = S(), el = UI.el('wk'); if (!s || !el || App.tab !== 'workout') return; const swap = o && o.swap, xs = s.exercises;
    if (typeof V.at === 'number' && !xs[V.at]) V.at = xs.length ? xs.length - 1 : null; if (V.at === 'warm' && !s.routine) V.at = null; if (V.at == null) V.at = xs.length ? 0 : s.routine ? 'warm' : null;
    const x = here(), ex = x && exOf(x); if (x && x.cardio) W.cardioCalc(x.cardio); const mode = modeOf(s, x), c = count(s), rowsAt = UI.el('wk-rows').getBoundingClientRect().top; el.dataset.at = V.at === 'warm' ? 'warm' : x ? 'ex' : 'empty'; el.dataset.mode = mode;
    put('wk-name', h(Engine.sessionName(s))); put('wk-sub', `${UI.icon('plan')}<span id="wk-clock">${elapsed(s)}</span>${c.all ? ` · ${c.done} of ${c.all} sets` : ''}`); UI.el('wk-fin').classList.toggle('on', allDone(s)); strip(s, o && o.first ? 'now' : swap || (o && o.centre)); figure(pictureOf(s));
    if (x) {
      put('wk-what', `<h2>${h(ex.name)}</h2><div class="cap">${x.cardio ? { light: 'Easy pace', moderate: 'Moderate: you can still talk', vigorous: 'Hard: only a few words at a time' }[x.cardio.intensity] || '' : W.isDone(x) ? `${work(x).length} set${work(x).length === 1 ? '' : 's'} done` : `${x.target && x.target.isNew ? 'First time · ' : ''}${aim(x, ex)}`}</div>`); put('wk-page', '');
      put('wk-why', x.cardio ? cardioWhy(x, ex) : why(x, ex)); const cur = x.cardio ? -1 : curSet(x), rec = x.cardio ? -1 : record(x, ex); keyed('wk-rows', x.cardio ? cardioRows(x) : x.sets.map((t, j) => rowOf(x, ex, t, j, mode === 'ask' ? j === V.ask : j === cur, rec))); if (x.cardio) cardioFill(x.cardio); put('wk-after', after(x, ex));
    } else { put('wk-what', ''); put('wk-page', V.at === 'warm' ? App.routines.page(s) : '<div class="wk-empty"><h2>Empty workout</h2><p class="cap">Add what you want to train. Weights and reps come from your last time.</p></div>'); if (V.at === 'warm') App.routines.fill(s, V.hold); }
    dock(mode, s, x, ex); if (swap || (o && o.first)) UI.el('wk-list').scrollTop = 0; fit(); tick(); if (x) reveal(!swap);
    if (swap) { move(UI.el('wk-in'), { transform: `translateX(${28 * swap}px)`, opacity: .3 }, 240); move(UI.el('wk-what'), { transform: `translateX(${16 * swap}px)`, opacity: .3 }, 240); } else if (x && !(o && o.first)) { const dy = rowsAt - UI.el('wk-rows').getBoundingClientRect().top; if (Math.abs(dy) > 3 && Math.abs(dy) < 200) move(UI.el('wk-in'), { transform: `translateY(${dy}px)` }, 260); }
  };
  const cardioWhy = (x, ex) => { let was = null; for (const q of Store.sessions) { const e = q.status === 'done' && q.id !== S().id ? (q.exercises || []).find((k) => k.exId === ex.id && k.cardio && k.cardio.minutes) : null; if (e) { was = `Last time ${e.cardio.minutes} min, ${UI.ago(q.date)}.`; break; } } const notes = notesOf(ex); return was || notes.length ? `<button class="wk-why" data-action="wk-note">${was ? `<span class="r"><span>${h(was)}</span></span>` : ''}${notes.map(([l, t]) => `<span class="wk-note"><b>${h(l)}:</b> ${h(t)}</span>`).join('')}</button>` : ''; };

  // ---------- clocks ----------
  // everything that ticks is worked out from timestamps, so a frozen or reloaded page is right again at the next tick
  const tick = () => {
    const s = S(); if (!s || App.tab !== 'workout' || document.hidden) return; const el = UI.el('wk-clock'), now = elapsed(s); if (el && el.textContent !== now) el.textContent = now; const t = UI.timer.state(), bar = UI.el('wk-prog'); if (!bar) return;
    const run = t.active && !(V.hold && V.hold.ready); bar.classList.toggle('on', run); if (run) bar.firstElementChild.style.transform = `scaleX(${V.hold ? 1 - t.left / t.total : Math.max(0, t.left / t.total)})`;
    if (V.hold) { const k = V.hold; put('wk-hold-t', k.ready ? String(t.left) : digits(UI.clock(t.total - t.left))); put('wk-hold-c', k.ready ? 'Get into position' : `of ${UI.clock(t.total)}`); put('wk-stop', k.ready ? 'Cancel' : 'Stop'); return; }
    const box = UI.el('wk-rest'); if (!box) return; const last = lastLog(s), since = last ? Math.max(0, Date.now() - last) / 1000 : 0, over = Date.now() - V.over < 9000;
    const [cls, big1, cap] = t.active ? ['down', digits(UI.clock(t.left)), 'rest'] : over ? ['go', 'Go', 'rest is over'] : last && since < 3600 ? ['up', digits(UI.clock(since)), 'since last set'] : ['idle', UI.icon('timer'), 'rest'];
    const sig = cls + big1; if (V.rest !== sig) { V.rest = sig; box.className = `wk-rest ${cls}`; UI.el('wk-rest-t').innerHTML = big1; UI.el('wk-rest-c').textContent = cap; }
  };
  // the countdown ends with a message at the top; on this screen the dock already says it, so nothing covers the header
  const quiet = () => Promise.resolve().then(() => { if (UI.pageOpen() || (UI.sheetOpen() && !UI.el('wk-rs'))) return; const t = UI.el('toast'); if (/^(Rest|Go|Hold|Get ready)/.test(t.textContent)) { t.className = 'toast'; try { t.hidePopover(); } catch (e) { /* not a popover */ } } });
  let was = false;
  const onTimer = (t) => { if (was && !t.active) { const up = UI.timer.label === 'Rest' && Date.now() >= UI.timer.end - 60; if (up && Date.now() - UI.timer.end < 9000) V.over = Date.now(); quiet(); tick(); if (up && UI.sheetOpen() && UI.el('wk-rs')) restSheet(true); } was = t.active; if (UI.el('wk-rs-t')) put('wk-rs-t', digits(UI.clock(t.left))); };

  // ---------- hold clock ----------
  const keepHold = (k) => { try { if (k) localStorage.setItem('hold', JSON.stringify(k)); else localStorage.removeItem('hold'); } catch (e) { /* storage blocked */ } };
  // job: { exId, j } for a set, { routine: true } for the warm-up; sec = how long. Three seconds to get into position first.
  W.hold = (job) => { UI.timer.unlock(); V.pad = null; V.hold = Object.assign({ sid: S().id, ready: true }, job); UI.timer.start(3, 'Get ready', { doneMsg: 'Go', onEnd: (spent, full) => { if (!V.hold) return; if (!full) { V.hold = null; W.draw(); return; } V.hold.ready = false; keepHold(Object.assign({ end: Date.now() + V.hold.sec * 1000 }, V.hold)); UI.timer.start(V.hold.sec, 'Hold', { doneMsg: 'Hold done', onEnd: held }); W.draw(); } }); W.draw(); };
  // sec = the seconds really held, less than planned when he stopped early
  const held = (sec) => {
    const k = V.hold, s = S(); V.hold = null; keepHold(null); if (!k || !s || s.id !== k.sid || sec < 1) { W.draw(); return; }
    if (k.routine) App.routines.held(s, sec); else { const i = s.exercises.findIndex((x, n) => x.exId === k.exId && (n === k.at || !s.exercises[k.at] || s.exercises[k.at].exId !== k.exId)), x = s.exercises[i], t = x && x.sets[k.j]; if (t && !t.done) { t.sec = sec; log(x, k.j); return; } }
    App.live.now(); W.draw();
  };
  const resumeHold = (s) => {
    let k = null; try { k = JSON.parse(localStorage.getItem('hold') || 'null'); } catch (e) { /* ignore */ } if (V.hold) return; const t = UI.timer.state(); if (t.active && t.label === 'Get ready') UI.timer.stop(); // reloaded in the three seconds before a hold: it never began
    if (!k) return; if (k.sid !== s.id) { keepHold(null); return; } const at = k.routine ? 'warm' : s.exercises[k.at] && s.exercises[k.at].exId === k.exId ? k.at : s.exercises.findIndex((x) => x.exId === k.exId); if (at !== -1) { V.at = at; V.j = null; V.ask = null; } // the clock belongs to this exercise, whichever was logged last
    if (t.active && t.label === 'Hold') { V.hold = k; UI.timer.onEnd = held; } else if (!t.active && Date.now() >= k.end) { V.hold = k; held(k.sec); } else keepHold(null);
  };

  // ---------- logging ----------
  const changed = (now) => { if (now) App.live.now(); else App.live.save(); W.draw(); };
  const startRest = (s, ex, warm) => { if (s.backdated || !App.settings().restTimer || allDone(s)) return; V.over = 0; UI.timer.start(warm ? 45 : Engine.restFor(ex, App.settings(), pr()), 'Rest'); };
  // a slipped extra digit would throw off every suggestion after it, so a number far above his usual is asked about once
  const sure = new WeakSet();
  const slip = (x, ex, t) => {
    if (sure.has(t) || !isWork(t)) return null; const did = W.hist(ex.id).flatMap((q) => q.sets), plan = x.target || {}; const w = Math.max(plan.w || 0, ...did.map((k) => k.w || 0)), n = Math.max((plan.reps && plan.reps[1]) || 0, ...did.map((k) => k.reps || 0));
    if (t.w && !ex.inverted && w > 0 && t.w > w * 2.2 && t.w - w > 9) return { f: 'w', now: App.fmtW(t.w), usual: App.fmtW(w) }; return !ex.timed && n > 0 && t.reps > 50 && t.reps > n * 3 ? { f: 'reps', now: `${t.reps} reps`, usual: n } : null;
  };
  const checked = (x, j, go) => {
    const s = S(), t = x.sets[j], odd = slip(x, exOf(x), t); if (!odd) { go(); return; }
    UI.confirm(`Log ${odd.now}?`, `That is far above your usual ${h(odd.usual)}.`, `Fix the ${odd.f === 'w' ? 'weight' : 'reps'}`, false, `Yes, ${odd.now}`).then((fix) => { if (S() !== s || x.sets[j] !== t || t.done) return; if (fix) { V.j = j; openPad(odd.f); } else { sure.add(t); go(); } });
  };
  const log = (x, j) => {
    const s = S(), ex = exOf(x), t = x.sets[j], f = field(ex);
    const missing = t.w == null && isWork(t) && !isBody(ex) ? 'w' : !t[f] ? f : null; if (missing) { V.j = j; openPad(missing); UI.haptic(); return; }
    if (t.w == null && !ex.timed) t.w = 0; t.done = true; t.ts = new Date().toISOString(); V.j = null; V.pad = null; V.just = j; V.over = 0;
    if (asks(ex, t)) { V.ask = j; work(x).forEach((q) => { if (!q.done && q.w == null) q.w = t.w; }); } else if (isWork(t)) refit(x, ex);
    const best = record(x, ex) === j; UI.haptic(best); startRest(s, ex, !isWork(t)); if (V.fill && V.ask == null) { fillAll(); return; } App.live.now(); W.draw(); V.just = null; const g = UI.el('wk-glow'); if (g && !calm.matches) { g.className = `wk-glow${best ? ' gold' : ''}`; void g.offsetWidth; g.classList.add('hit'); }
  };
  // leaving the question open counts as skipping it
  const settle = () => { const x = here(), t = x && V.ask != null && x.sets[V.ask]; if (t) { letGo(t.ts); V.ask = null; refit(x, exOf(x)); App.live.now(); } closePad(); };
  const takeBack = (x, j) => { const s = S(), t = x.sets[j], latest = t.ts && Date.parse(t.ts) >= lastLog(s); t.done = false; t.rir = null; delete t.ts; V.ask = null; V.pad = null; V.j = j; refit(x, exOf(x)); if (latest && UI.timer.active && UI.timer.label === 'Rest') UI.timer.stop(); UI.haptic(); changed(true); };
  App.actions['wk-log'] = () => {
    const x = here(); if (!x || x.cardio) return; UI.timer.unlock(); closePad(); const j = curSet(x), t = x.sets[j]; if (!t) return; if (t.done) { V.j = null; UI.haptic(); W.draw(); return; }
    const ex = exOf(x), clock = ex.timed && isWork(t) && !S().backdated && t.sec && (t.w != null || isBody(ex)); checked(x, j, () => { if (!clock) { log(x, j); return; } V.j = j; UI.haptic(); W.hold({ exId: x.exId, at: V.at, j, sec: t.sec }); });
  };
  App.actions['wk-check'] = (b) => { const x = here(), j = +b.dataset.j, t = x && x.sets[j]; if (!t || V.hold) return; UI.timer.unlock(); if (t.done) { if (t.ts && Date.now() - Date.parse(t.ts) < 600) return; takeBack(x, j); return; } settle(); checked(x, j, () => log(x, j)); }; // a second tap right after the first is not an undo
  App.actions['wk-load'] = (b) => { const x = here(), j = +b.dataset.j; if (!x || !x.sets[j] || V.hold) return; const same = V.ask == null && curSet(x) === j; settle(); V.j = j; UI.haptic(); if (same && !V.pad) { const ex = exOf(x); openPad(UI.el('wk-v-w') ? 'w' : field(ex)); } else W.draw(); };
  App.actions['wk-rir'] = (b) => { const x = here(), t = x && x.sets[V.ask]; if (!t) return; t.rir = +b.dataset.v; V.ask = null; V.j = null; refit(x, exOf(x)); UI.haptic(); if (V.fill) fillAll(); else changed(true); };
  App.actions['wk-skip'] = () => { const x = here(); if (!x || V.ask == null) return; settle(); V.j = null; if (V.fill) fillAll(); else W.draw(); };
  App.actions['wk-ask'] = () => { const x = here(); if (!x) return; V.ask = curSet(x); W.draw(); };
  App.actions['wk-hint'] = () => { const x = here(), ex = x && exOf(x), tip = x && hint(x, ex); if (!tip) return; x.sets.forEach((t) => { if (!t.done && isWork(t)) { t.w = tip.w; t.reps = tip.reps; } }); (x.target.plan || []).forEach((p) => { p.w = tip.w; p.reps = tip.reps; }); x.target.rationale = [`Do about ${tip.reps}, then say how many more you could do and the app sets the rest. ${App.fmtW(tip.w)} is worked out from your ${tip.from}.`]; UI.haptic(); changed(); };
  App.actions['wk-stop'] = () => { UI.haptic(); UI.timer.stop(); };

  // ---------- changing numbers ----------
  // typed marks a set whose numbers are the owner's, not the app's: the plan leaves it alone and Finish asks about it. Stepping back to the suggestion clears it.
  const given = new WeakMap();
  const edit = (x, t, fn) => { if (!given.has(t)) given.set(t, t.typed ? null : { w: t.w, reps: t.reps, sec: t.sec }); fn(); const g = given.get(t), same = g && ['w', 'reps', 'sec'].every((f) => (g[f] == null ? t[f] == null : t[f] != null && Math.abs(g[f] - t[f]) < 1e-3)); if (same) { delete t.typed; given.delete(t); } else t.typed = true; if (t.done) refit(x, exOf(x)); };
  const target = () => { const x = here(); if (!x) return null; if (x.cardio) return { x, o: x.cardio }; const j = curSet(x); return j < 0 ? null : { x, o: x.sets[j], j }; };
  const step = (f, dir) => {
    if (V.at === 'warm') return App.routines.step(f, dir); const a = target(); if (!a) return false; const { x, o } = a;
    if (x.cardio) { const [, by, lo, hi] = CARDIO[f], z = zones(); const from = o[f] == null ? (f === 'avgHr' ? (z ? z.moderate[0] : 120) : 0) - (dir > 0 ? by : 0) : o[f]; const k = from / by, v = +Math.min(hi, Math.max(lo, (dir > 0 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1) * by)).toFixed(1); if (v === o[f]) return false; o[f] = v; o.typed = true; W.cardioCalc(o); }
    else {
      const ex = exOf(x); V.j = a.j;
      if (f === 'w') { const inc = Engine.incrementUser(ex, pr(), W.hist(ex.id)), bar = Engine.barKg(ex, pr()); if (o.w == null) { if (dir < 0) return false; const tip = hint(x, ex); edit(x, o, () => { o.w = tip ? tip.w : bar || Engine.fromUser(inc, units()); }); } else { const w = Engine.nextLoad(o.w, dir, inc, units(), bar); if (Math.abs(w - o.w) < 1e-6) return false; edit(x, o, () => { o.w = w; }); } }
      else { const by = f === 'sec' ? 5 : 1, v = o[f] == null ? by : Math.max(f === 'sec' ? 5 : 1, dir > 0 ? (Math.floor(o[f] / by) + 1) * by : (Math.ceil(o[f] / by) - 1) * by); if (v === o[f]) return false; edit(x, o, () => { o[f] = v; }); }
    }
    if (V.pad) Object.assign(V.pad, { f, fresh: true, was: o[f], text: shown(x, o, f) }); App.live.save(); W.draw(); return true;
  };
  const shown = (x, o, f) => (o[f] == null ? '' : f === 'w' ? num(o[f]) : String(o[f]));
  const openPad = (f) => { const a = target(); if (!a) return; if (a.j != null) V.j = a.j; if (V.pad) closePad(); V.pad = { f, fresh: true, was: a.o[f] == null ? null : a.o[f], text: shown(a.x, a.o, f) }; W.draw(); const box = UI.q('.wk-step.on, .wk-mini.on'); if (box && a.o[f] == null && !calm.matches) box.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 260 }); };
  // an emptied field goes back to what it was
  const putBack = (p, a) => { if (a.x.cardio) a.o[p.f] = p.was; else edit(a.x, a.o, () => { a.o[p.f] = p.was; }); App.live.save(); };
  const closePad = () => { const p = V.pad, a = p && target(); V.pad = null; if (p && a && !p.fresh && UI.num(p.text) == null) putBack(p, a); };
  App.actions['wk-pad'] = (b) => { if (V.hold) return; const f = b.dataset.f; UI.haptic(); if (V.pad && V.pad.f === f) { closePad(); W.draw(); } else openPad(f); };
  const press = (k) => {
    const p = V.pad, a = p && target(); if (!a) return;
    if (k === 'go') { UI.haptic(); const next = p.f === 'w' ? field(exOf(a.x)) : null; closePad(); if (V.fill && (a.x.cardio ? a.o.minutes : a.o.w != null)) fillAll(); else if (next) openPad(next); else W.draw(); return; }
    let t = p.fresh ? '' : p.text; if (k === 'del') t = t.slice(0, -1); else if (k === '.') { if (t.includes('.') || (p.f !== 'w' && !a.x.cardio)) return; t = `${t || '0'}.`; } else { const [whole, part] = t.split('.'); if (part != null ? part.length >= 2 : whole.length >= (p.f === 'w' ? 4 : 3)) return; t = t === '0' ? k : t + k; }
    p.fresh = false; p.text = t; UI.haptic(); const v = UI.num(t);
    if (v != null) { if (a.x.cardio) { const hi = CARDIO[p.f][3]; a.o[p.f] = Math.min(hi, v); a.o.typed = true; W.cardioCalc(a.o); } else edit(a.x, a.o, () => { a.o[p.f] = p.f === 'w' ? Engine.fromUser(v, units()) : Math.round(v); }); App.live.save(); } else putBack(p, a);
    W.draw();
  };

  // ---------- moving between exercises ----------
  W.to = (at) => { if (at == null || V.hold) return; const old = V.at; settle(); V.news = null; V.fill = false; const pos = (v) => (v === 'warm' ? -1 : v == null ? -2 : v); if (at === old) { V.j = null; W.draw(); return; } V.at = at; V.j = null; UI.haptic(); W.draw({ swap: pos(at) > pos(old) ? 1 : -1 }); };
  const beside = (dir) => { const s = S(), n = s.exercises.length; if (V.at === 'warm') return dir > 0 && n ? 0 : null; if (typeof V.at !== 'number') return null; const i = V.at + dir; return i >= 0 && i < n ? i : i < 0 && s.routine ? 'warm' : null; };
  App.actions['wk-jump'] = (b) => { UI.timer.unlock(); UI.closeSheet(); W.to(b.dataset.at === 'warm' ? 'warm' : +b.dataset.at); };
  // after the warm-up: on to the first exercise not done yet
  W.onward = () => { const s = S(), i = nextOpen(s, -1); if (i >= 0) { W.to(i); return; } W.draw(); if (!s.exercises.length) setTimeout(() => { if (S() === s && !s.exercises.length && App.tab === 'workout' && !UI.sheetOpen() && !UI.pageOpen()) App.actions['wk-add'](); }, 320); };
  App.actions['wk-min'] = () => { UI.haptic(); App.go('today'); };
  App.actions['wk-how'] = () => { const x = here(); if (x) { closePad(); W.draw(); App.exercisePage(x.exId, { from: 'workout' }); } };
  App.actions['wk-add'] = () => {
    const s = S(), x = here(); closePad(); W.draw();
    App.addSheet({ title: 'Add exercises', button: (n) => (n ? `Add ${n} exercise${n === 1 ? '' : 's'}` : 'Pick exercises'), exclude: s.exercises.map((q) => q.exId), near: x ? x.exId : null, onPick: (ids) => {
      const list = [].concat(ids || []); if (!list.length || !S()) return; const first = App.addToWorkout(list), cur = here(); UI.haptic(); if (V.at === 'warm' ? warmOpen(S()) : cur && (V.ask != null || !W.isDone(cur))) W.draw({ centre: true }); else W.to(first);
      const el = UI.el('wk-strip'), fresh = el && UI.q('.new', el); if (fresh && !fresh.classList.contains('cur')) el.scrollTo({ left: fresh.offsetLeft - 120, behavior: calm.matches ? 'auto' : 'smooth' });
    } });
  };
  App.actions['wk-swap'] = () => { const x = here(); if (!x) return; closePad(); W.draw(); App.swapSheet(x.exId, (id) => { const s = S(), k = s ? s.exercises.indexOf(x) : -1; if (k < 0) return; settle(); V.at = App.swapInWorkout(k, id); const now = s.exercises[V.at]; if (x.note && !now.note && !s.exercises.includes(x)) { now.note = x.note; App.live.now(); } V.j = null; V.ask = null; UI.haptic(); W.draw({ swap: 1 }); }, { exclude: S().exercises.map((q) => q.exId) }); };

  // ---------- one exercise: sets, notes, order ----------
  App.actions['wk-add-set'] = () => { const x = here(); if (!x || x.cardio) return; UI.changed(); closePad(); const ex = exOf(x), last = work(x).slice(-1)[0] || (x.target && x.target.plan && x.target.plan[0]) || {}; x.sets.push({ type: 'work', w: last.w == null ? null : last.w, reps: last.reps == null ? null : last.reps, sec: last.sec == null ? null : last.sec, rir: null, done: false }); V.j = null; if (x.adjust || work(x).some((t) => t.done)) refit(x, ex); if (x.adjust) x.adjust.was = x.adjust.was.filter((c) => c.i < work(x).length - 1); UI.haptic(); changed(true); const list = UI.el('wk-list'); list.scrollTo({ top: list.scrollHeight, behavior: calm.matches ? 'auto' : 'smooth' }); }; // the button stays in reach for one more
  App.actions['wk-why'] = () => {
    const x = here(), ex = x && exOf(x); if (!x) return; const begun = work(x).some((t) => t.done), all = [told(x, ex)].filter(Boolean).concat(sentences((x.target || {}).rationale, (x.target || {}).plan)).filter((q) => !(begun && /on set 1 /.test(q))), notes = notesOf(ex);
    UI.sheet(`<h2>Why these numbers</h2><div class="stack" data-select>${all.map((q) => `<p>${h(q)}</p>`).join('')}</div>${notes.length ? `<h3 class="wk-h3">Your notes</h3><div class="stack" data-select>${notes.map(([l, t]) => `<p><b>${h(l === 'Note' ? 'Every time' : l)}:</b> ${h(t)}</p>`).join('')}</div>` : ''}<div class="g2" style="margin-top:20px"><button class="btn q" data-action="wk-note">${notes.length ? 'Edit notes' : 'Add a note'}</button><button class="btn" data-action="sheet-close">Got it</button></div>`);
  };
  // a note field grows with its text, and Return closes the keyboard
  const growing = (a, least) => { const grow = () => { a.style.height = 'auto'; a.style.height = `${Math.max(least, a.scrollHeight)}px`; }; grow(); a.addEventListener('input', grow); a.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); a.blur(); } }); };
  let noteT = null;
  App.actions['wk-note'] = () => {
    const x = here(), ex = x && exOf(x); if (!x) return; closePad(); W.draw(); const keep = Store.exPref(ex.id).note || '', old = lastNote(ex.id); // a question about the set just logged stays open meanwhile
    const area = (id, label, val, ph) => `<div class="field"><label for="${id}">${label}</label><textarea class="input wk-area" id="${id}" rows="1" placeholder="${ph}" enterkeyhint="done">${h(val)}</textarea></div>`;
    const save = () => { clearTimeout(noteT); noteT = null; const a = UI.el('wk-n1'), b = UI.el('wk-n2'); if (a && a.value !== x.note) { x.note = a.value; App.live.save(); } if (b && b.value !== (Store.exPref(ex.id).note || '')) { Store.setExPref(ex.id, { note: b.value }); } };
    const away = () => { if (document.hidden) save(); }; document.addEventListener('visibilitychange', away, true); // on the way down, so before session.js stores the workout
    UI.sheet(`<h2>Notes</h2>${old ? `<p class="cap wk-old" data-select><b>${h(shortDay(old.date))}:</b> ${h(old.text)}</p>` : ''}${area('wk-n1', 'Today', x.note || '', 'How did it go?')}${area('wk-n2', 'Every time you do this exercise', keep, 'Seat height, grip, machine')}<button class="btn" data-action="sheet-close">Done</button>`, () => { document.removeEventListener('visibilitychange', away, true); save(); W.draw(); }, { label: `Notes for ${ex.name}` });
    UI.qa('.wk-area').forEach((a) => { growing(a, 50); a.addEventListener('input', () => { clearTimeout(noteT); noteT = setTimeout(save, 600); }); });
  };
  const restKey = (ex) => (Engine.isCompound(ex) ? 'restCompound' : 'restIsolation');
  const setting = (patch) => { const settings = Object.assign({}, App.settings(), patch); Store.profile = Object.assign({}, Store.profile, { settings }); Store.saveProfile({ settings: patch }); }; // at once here, the stored copy follows
  App.actions['wk-more'] = () => { if (!here()) return; closePad(); W.draw(); moreSheet(); };
  const moreSheet = (keep) => {
    const s = S(), x = here(); if (!x) return; const ex = exOf(x), i = V.at, n = s.exercises.length, j = x.cardio ? -1 : curSet(x), last = j >= 0 ? j : x.sets.length - 1; const row = (act, icon, t, sub, cls, off) => `<button class="li plain ${cls || ''}" data-action="${act}" ${off ? 'disabled' : ''}><span class="wk-ic">${UI.icon(icon)}</span><span class="sp"><b>${t}</b>${sub ? `<span class="cap">${sub}</span>` : ''}</span></button>`;
    const ramp = !x.cardio && !x.sets.some((t) => !isWork(t) || t.done) ? warmups(x, ex) : [], open = x.sets.some((t) => !isWork(t) && !t.done);
    UI.sheet(`<h2>${h(ex.name)}</h2><div class="list">${x.cardio || !x.sets.length ? '' : row('wk-set-del', 'minus', `Remove ${setName(x, last)}`, h(App.fmtSet(ex, x.sets[last])))}${ramp.length ? row('wk-ramp', 'flame', 'Add warm-up sets', h(ramp.map((t) => App.fmtSet(ex, t)).join(' · '))) : open ? row('wk-unramp', 'flame', 'Remove warm-up sets') : ''}${s.backdated && !W.isDone(x) && !x.cardio ? row('wk-fill', 'check', 'Fill as planned', 'Logs every open set with the planned numbers') : ''}${n > 1 ? row('wk-earlier', 'back', 'Move earlier', `Now ${i + 1} of ${n}`, '', i === 0) + row('wk-later', 'chev', 'Move later', 'Or hold its picture at the top and drag it', '', i === n - 1) : ''}${s.backdated || x.cardio ? '' : row('wk-rest', 'timer', 'Rest length', `${UI.clock(Engine.restFor(ex, App.settings(), pr()))} between sets`)}${x.cardio && x.cardio.done ? row('wk-cardio-undo', 'rewind', 'Not done after all') : ''}${row('wk-remove', 'trash', 'Remove exercise', '', 'wk-bad')}</div>`, null, { keep });
  };
  const warmups = (x, ex) => { const t = work(x)[0]; return t && t.w ? Engine.warmups(ex, t.w, pr(), { first: true, targetReps: t.reps || 8, bodyKg: App.bodyweightKg() }) : []; };
  App.actions['wk-ramp'] = () => { UI.closeSheet(); const x = here(); if (!x) return; x.sets = warmups(x, exOf(x)).concat(x.sets); V.j = null; changed(true); };
  App.actions['wk-unramp'] = () => { UI.closeSheet(); const x = here(); if (!x) return; const asked = V.ask == null ? null : x.sets[V.ask]; x.sets = x.sets.filter((t) => isWork(t) || t.done); V.j = null; if (asked) V.ask = x.sets.indexOf(asked); changed(true); };
  App.actions['wk-set-del'] = async () => {
    UI.closeSheet(); const x = here(); if (!x) return; const j = curSet(x), t = x.sets[j >= 0 ? j : x.sets.length - 1]; if (!t) return;
    if (t.done && !(await UI.confirm(`Remove ${setName(x, x.sets.indexOf(t))}?`, `${h(App.fmtSet(exOf(x), t))} is logged. It will be dropped from this workout.`, 'Remove', true))) return; const k = x.sets.indexOf(t); if (k < 0 || !S()) return; const asked = V.ask == null ? null : x.sets[V.ask]; x.sets.splice(k, 1); V.j = null; V.ask = asked && asked !== t ? x.sets.indexOf(asked) : null; refit(x, exOf(x)); changed(true);
  };
  const shift = (from, to) => { const xs = S().exercises, cur = here(); if (to < 0 || to >= xs.length || from === to) return false; xs.splice(to, 0, xs.splice(from, 1)[0]); if (cur) V.at = xs.indexOf(cur); return true; };
  const nudge = (d) => { if (typeof V.at === 'number' && shift(V.at, V.at + d)) { UI.haptic(); App.live.now(); W.draw({ centre: true }); moreSheet(true); } }; // the rows stay where they are, so one more tap moves it one more place
  App.actions['wk-earlier'] = () => nudge(-1); App.actions['wk-later'] = () => nudge(1);
  App.actions['wk-remove'] = async () => {
    UI.closeSheet(); const s = S(), x = here(); if (!x) return; const n = x.sets.filter((t) => t.done).length, name = exOf(x).name; if ((n || (x.cardio && x.cardio.done)) && !(await UI.confirm(`Remove ${name}?`, n ? `${n} logged set${n === 1 ? '' : 's'} will be dropped from this workout.` : 'It is marked as done.', 'Remove', true))) return;
    const i = s.exercises.indexOf(x); if (i < 0 || S() !== s) return; const was = s.passed, back = () => { V.j = null; V.ask = null; V.fit = ''; App.live.now(); }; if (!n && !(x.cardio && x.cardio.done)) App.passOver(s, x.exId); s.exercises.splice(i, 1); V.at = s.exercises.length ? Math.min(i, s.exercises.length - 1) : null; back(); W.draw({ swap: 1 });
    UI.toast(`${name} removed`, '', { label: 'Undo', run: () => { if (S() !== s || s.exercises.includes(x)) return; s.exercises.splice(Math.min(i, s.exercises.length), 0, x); if (!(was || []).some((q) => q.id === x.exId) && s.passed) s.passed = s.passed.filter((q) => q.id !== x.exId); V.at = s.exercises.indexOf(x); back(); W.draw({ swap: -1 }); } });
  };
  // "I did it roughly as prescribed": every open set takes the planned numbers and is marked done
  const fill = (x) => {
    const ex = exOf(x), t = x.target || {}, f = field(ex), known = work(x).find((q) => q.w != null), w = known ? known.w : t.w; if (w == null && !isBody(ex)) return false; const usual = f === 'sec' ? t.targetSec || (t.reps && t.reps[0]) : t.targetReps || (t.reps && t.reps[0]);
    x.sets.forEach((q) => { if (q.done || !isWork(q)) return; if (q.w == null && !ex.timed) q.w = w == null ? 0 : w; if (q.w == null && !isBody(ex)) q.w = w; if (!q[f]) q[f] = usual || Engine.repRangeFor(ex, pr())[0]; q.done = true; }); delete x.adjust; return true;
  };
  App.actions['wk-fill'] = () => { UI.closeSheet(); const x = here(); if (!x) return; settle(); if (!fill(x)) { openPad('w'); return; } V.j = null; UI.haptic(); if (V.fill) fillAll(); else changed(true); };
  App.actions['wk-approx'] = () => { const s = S(); s.approx = !s.approx; UI.haptic(); if (s.approx) V.ask = null; changed(true); };

  // ---------- cardio ----------
  App.actions['wk-effort'] = (b) => { const x = here(); if (!x || !x.cardio) return; x.cardio.intensity = b.dataset.v; x.cardio.typed = true; W.cardioCalc(x.cardio); UI.haptic(); changed(); };
  App.actions['wk-cardio-log'] = () => { const x = here(); if (!x || !x.cardio) return; UI.timer.unlock(); if (!x.cardio.minutes) { openPad('minutes'); return; } W.cardioCalc(x.cardio); x.cardio.done = true; UI.haptic(true); changed(true); };
  App.actions['wk-cardio-undo'] = () => { UI.closeSheet(); const x = here(); if (x && x.cardio) { x.cardio.done = false; changed(true); } };

  // ---------- rest ----------
  // over: the rest has just run out while this sheet was open. The big button stays harmless then, because he may be about to press "Skip rest".
  const restSheet = (over) => {
    const x = here(), ex = x && !x.cardio ? exOf(x) : null, t = UI.timer.state(), on = t.active && t.label === 'Rest', auto = !!App.settings().restTimer, len = ex ? Engine.restFor(ex, App.settings(), pr()) : 120;
    const html = `<h2>Rest</h2>${on ? `<div class="wk-clock"><button class="btn q" data-action="wk-rest-by" data-d="-30">−30</button><b id="wk-rs-t">${digits(UI.clock(t.left))}</b><button class="btn q" data-action="wk-rest-by" data-d="30">+30</button></div><button class="btn" data-action="wk-rest-skip">Skip rest</button>` : over === true ? '<div class="wk-clock over"><b>Go</b></div><button class="btn" data-action="sheet-close">Next set</button>' : `<button class="btn" data-action="wk-rest-go">${UI.icon('timer')} Start ${UI.clock(len)}</button>`}
      <div id="wk-rs" style="margin-top:10px"><button class="switch" role="switch" aria-checked="${auto}" data-action="wk-rest-auto"><span><b>Always start automatically</b><span class="cap">After every set, with a sound at the end</span></span><i class="toggle"></i></button>
      ${ex ? `<div class="switch"><span><b>Rest length</b><span class="cap">${Engine.isCompound(ex) ? 'For all big lifts' : 'For all smaller lifts'}</span></span><span class="wk-mini"><button class="wk-key" data-action="wk-rest-len" data-d="-15" aria-label="Shorter">${UI.icon('minus')}</button><span class="wk-val"><b>${UI.clock(len)}</b></span><button class="wk-key" data-action="wk-rest-len" data-d="15" aria-label="Longer">${UI.icon('plus')}</button></span></div>` : ''}</div>`;
    if (UI.sheetOpen() && UI.el('wk-rs')) { UI.el('sheet-body').innerHTML = html; return; } UI.sheet(html);
  };
  App.actions['wk-rest'] = () => { if (!S()) return; UI.timer.unlock(); UI.haptic(); restSheet(); };
  App.actions['wk-rest-by'] = (b) => { UI.haptic(); UI.timer.adjust(+b.dataset.d); if (UI.timer.active) restSheet(); };
  App.actions['wk-rest-skip'] = () => { UI.haptic(); UI.timer.stop(); UI.closeSheet(); };
  App.actions['wk-rest-go'] = () => { const x = here(); UI.haptic(); V.over = 0; UI.timer.start(x && !x.cardio ? Engine.restFor(exOf(x), App.settings(), pr()) : 120, 'Rest'); UI.closeSheet(); tick(); };
  App.actions['wk-rest-auto'] = () => {
    const on = !App.settings().restTimer; setting({ restTimer: on }); UI.haptic(); const s = S(), x = here(), last = s ? lastLog(s) : 0;
    if (on && !UI.timer.active && x && !x.cardio && last) { const more = Math.round(Engine.restFor(exOf(x), App.settings(), pr()) - (Date.now() - last) / 1000); if (more > 5) UI.timer.start(more, 'Rest'); } restSheet();
  };
  App.actions['wk-rest-len'] = (b) => { const x = here(); if (!x) return; const ex = exOf(x), v = Math.min(600, Math.max(15, Engine.restFor(ex, App.settings(), pr()) + +b.dataset.d)); setting({ [restKey(ex)]: v }); UI.haptic(); restSheet(); };

  // ---------- the whole workout ----------
  // a new plan for the sets still to do, after the rep range or the day has changed
  const retarget = (s, x) => { const ex = Engine.ex(x.exId); if (!ex || x.cardio || !x.target || W.isDone(x) || idle(x)) return; x.target = App.buildSessionExercise(ex, { readiness: s.readiness, deload: s.deload, plannedSets: work(x).length, excludeSessionId: s.id, date: s.backdated ? s.date : null }).target; refit(x, ex); };
  // moves a workout logged afterwards to another day, at the same time of day but never into the future
  const setDay = (s, ymd) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(ymd) || ymd > Engine.today() || ymd === s.date) return; const a = Date.parse(s.startedAt), long = s.endedAt ? Date.parse(s.endedAt) - a : 0, t = new Date(a), d = Engine.parse(ymd); d.setHours(t.getHours(), t.getMinutes(), 0, 0);
    const from = Math.min(d.getTime(), Date.now() - long); s.date = ymd; s.startedAt = new Date(from).toISOString(); if (s.endedAt) s.endedAt = new Date(from + long).toISOString(); const p = pr().program, easy = p && (p.deloadFrom || p.lastDeloadWeek); s.deload = !!(easy && p.deloadUntil && ymd >= easy && ymd <= p.deloadUntil); // as App.createSession does
    s.exercises.forEach((x) => retarget(s, x)); App.live.now(); W.draw();
  };
  const listed = (x) => { const ex = exOf(x), n = work(x), did = n.filter((t) => t.done), t = n.find((q) => !q.done); if (x.cardio) return `${x.cardio.minutes || 0} min`; return !t ? (did.length ? App.fmtSets(ex, did) : 'Not done') : did.length ? `${did.length} of ${n.length} sets done` : `${n.length} set${n.length === 1 ? '' : 's'} · ${t.w == null && !isBody(ex) && !ex.timed ? 'first time' : App.fmtSet(ex, t)}`; };
  const listHtml = (s) => { const line = (at, pic, name, sub, done) => `<button class="li ${String(V.at) === String(at) ? 'cur' : ''}" data-action="wk-jump" data-at="${at}" ${V.hold ? 'disabled' : ''}>${pic}<span class="sp"><b class="clip">${h(name)}</b><span class="cap clip">${h(sub)}</span></span>${done ? `<i class="ok">${UI.icon('check')}</i>` : ''}</button>`; const r = s.routine;
    return `<div class="list wk-all-ex">${r ? line('warm', Fig.thumb(App.routines.figure(s), 's44'), r.name, r.skipped ? 'Skipped' : r.done ? App.routines.did(r) : App.routines.summary(r), r.done) : ''}${s.exercises.map((x, i) => line(i, Fig.thumb(exOf(x), 's44'), exOf(x).name, listed(x), W.isDone(x))).join('')}</div>`; };
  App.actions['wk-title'] = () => {
    const s = S(); if (!s) return; closePad(); W.draw(); const auto = Engine.sessionName(Object.assign({}, s, { dayName: 'Custom session' })), own = Engine.GENERIC_NAMES.includes(s.dayName) ? '' : s.dayName; const set = s.setup, ease = s.readiness ? Engine.readinessAdjust(s.readiness) : null, spare = App.routines.spare(s), sport = App.sportNote ? App.sportNote(s) : ''; // sportNote returns safe html
    const facts = [s.before ? `From ${UI.fmtDate(s.date)}. Finish keeps your changes.` : s.backdated ? '' : `Started ${new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${s.date === Engine.today() ? '' : `, ${UI.fmtDate(s.date)}`}`, s.deload ? 'Easy week: half the sets, 10% lighter' : '', ease && ease.loadFactor < 1 && !s.deload ? `Run down: ${Math.round((1 - ease.loadFactor) * 100)}% lighter${ease.setDelta ? ' and one set fewer' : ''} today` : '', set && set.minutes ? `Made to fit ${set.minutes} minutes` : '', set && set.swapped && set.swapped.length ? set.swapped.map((q) => `${q.to} instead of ${q.from}`).join(', ') : '', set && set.dropped && set.dropped.length ? `Left out: ${set.dropped.join(', ')}` : ''].filter(Boolean);
    UI.sheet(`<h2>This workout</h2>${s.exercises.length ? listHtml(s) : ''}${s.exercises.length > 1 ? '<p class="cap wk-tosort">To change the order, hold a picture at the top of the workout and drag it.</p>' : ''}<div class="field"><label for="wk-nm">Name</label><input class="input" id="wk-nm" value="${h(own)}" placeholder="${h(auto)}" maxlength="40" enterkeyhint="done" autocomplete="off"></div>${s.backdated && !s.before ? `<div class="field"><label for="wk-day">Day</label><input class="input" type="date" id="wk-day" value="${h(s.date)}" max="${Engine.today()}"></div>` : ''}<div class="stack wk-facts">${facts.map((f) => `<p class="cap">${h(f)}</p>`).join('')}${sport ? `<p class="cap">${sport}</p>` : ''}</div>${spare.map((r) => `<button class="btn q" data-action="rt-attach" data-id="${h(r.id)}" style="margin-bottom:10px">${UI.icon(s.routine ? 'swap' : 'plus')} ${h(r.name)}${s.routine ? ' instead' : ''}</button>`).join('')}<button class="btn" data-action="sheet-close">Done</button><button class="link wk-bad center" data-action="wk-discard" style="margin-top:8px">${s.before ? 'Undo my changes' : 'Discard workout'}</button>`, () => W.draw());
    const el = UI.el('wk-nm'); el.addEventListener('input', () => { s.dayName = el.value.trim() || 'Custom session'; App.live.save(); }); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); UI.closeSheet(); } }); // on a computer the same Enter would press the title button again
    const day = UI.el('wk-day'); if (day) day.addEventListener('change', () => { setDay(s, day.value); if (!day.value) day.value = s.date; });
  };
  const discard = () => { const id = S().id; UI.closeAll(); V.hold = null; keepHold(null); App.discardSession(id); App.go('today'); };
  App.actions['wk-discard'] = async () => { UI.closeSheet(); const s = S(), n = s ? count(s).done : 0, r = s && s.routine, what = s ? [n ? `${n} logged set${n === 1 ? '' : 's'}` : '', cardioMin(s) ? `${cardioMin(s)} min of cardio` : '', r && !r.skipped && (r.done || r.roundsDone || r.holdSec) ? 'the warm-up' : ''].filter(Boolean) : []; const line = what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}` : what[0] || '';
    if (s && s.before) { if ((await UI.confirm('Undo your changes?', 'The workout goes back to how it was before you opened it again.', 'Undo changes', true, 'Keep them')) && S() === s) discard(); return; }
    if (s && (await UI.confirm('Discard this workout?', line ? `${h(line.charAt(0).toUpperCase() + line.slice(1))} will be deleted. This cannot be undone.` : 'Nothing is logged in it yet.', 'Discard', true, 'Keep it')) && S() === s) discard(); };
  // sets he typed into and never checked; one that still lacks its weight cannot be counted
  const lostSets = (s) => { const all = App.forgottenSets(s); return s.exercises.flatMap((x) => (x.sets || []).filter((t) => all.includes(t) && (t.w != null || isBody(exOf(x))))); };
  // cardio that was filled in but never marked done is asked about like a set without a check
  const openCardio = (s) => s.exercises.filter((x) => x.cardio && !x.cardio.done && x.cardio.minutes && (x.cardio.typed || s.exercises.every((q) => q.cardio)));
  App.actions['wk-finish'] = async () => {
    const s = S(); if (!s) return; if (V.hold) UI.timer.stop(); settle(); W.draw(); const lost = lostSets(s), run = openCardio(s), c = count(s), n = lost.length + run.length;
    if (!App.hasWork(s) && !n && !(s.backdated && c.all)) { if (s.before) { App.actions['wk-discard'](); return; } if (await UI.confirm('Nothing logged yet', 'Discard this workout?', 'Discard', true, 'Keep training')) if (S() === s) discard(); return; }
    if (n) { const rows = s.exercises.map((x) => { const ex = exOf(x), mine = (x.sets || []).filter((t) => lost.includes(t)); return mine.length ? `${ex.name}: ${App.fmtSets(ex, mine)}` : run.includes(x) ? `${ex.name}: ${x.cardio.minutes} min` : ''; }).filter(Boolean); UI.sheet(`<h2>${lost.length ? `${n} ${run.length ? 'things have' : n === 1 ? 'set has' : 'sets have'} numbers but no check` : 'Cardio is not marked as done'}. Count ${n === 1 ? 'it' : 'them'}?</h2><div class="stack wk-facts">${rows.map((r) => `<p>${h(r)}</p>`).join('')}</div><div class="stack"><button class="btn" data-action="wk-end" data-count="1">Count ${n === 1 ? 'it' : 'them'} and finish</button><button class="btn q" data-action="${App.hasWork(s) ? 'wk-end' : 'wk-discard'}">${App.hasWork(s) ? `Finish without ${n === 1 ? 'it' : 'them'}` : s.before ? 'Undo my changes' : 'Discard workout'}</button><button class="btn q" data-action="sheet-close">Keep training</button></div>`); return; }
    if (allDone(s)) { end(); return; }
    const open = c.all - c.done, todo = s.exercises.filter((x) => !W.isDone(x) && !idle(x)).map((x) => exOf(x).name); UI.sheet(`<h2>Finish now?</h2><p class="cap" style="margin-bottom:18px">${c.all ? `${c.done} of ${c.all} sets are done. ` : ''}${todo.length && todo.length < 4 ? `Not finished: ${h(todo.join(', '))}. ` : ''}Only what you logged is saved.</p><div class="stack">${App.hasWork(s) ? '<button class="btn" data-action="wk-end">Finish workout</button>' : ''}${s.backdated && open ? `<button class="btn ${App.hasWork(s) ? 'q' : ''}" data-action="wk-end" data-fill="1">Fill ${c.done ? 'the rest' : 'everything'} as planned and finish</button>` : ''}<button class="btn q" data-action="sheet-close">${s.backdated ? 'Keep logging' : 'Keep training'}</button></div><button class="link wk-bad center" data-action="wk-discard" style="margin-top:8px">${s.before ? 'Undo my changes' : 'Discard workout'}</button>`);
  };
  App.actions['wk-end'] = (b) => {
    const s = S(); if (!s) return; if (b.dataset.count) { const at = new Date(lastLog(s) || Date.parse(s.startedAt) || Date.now()).toISOString(); lostSets(s).forEach((t) => { t.done = true; t.ts = at; if (t.w == null) t.w = 0; }); letGo(at); // the time of the last set he did check: Finish may come hours later and must not count them as training
      openCardio(s).forEach((x) => { W.cardioCalc(x.cardio); x.cardio.done = true; }); App.live.now(); W.draw(); } // stored before the question about the warm-up, which may stay open
    if (b.dataset.fill) { fillAll(); return; } UI.closeSheet(); end();
  };
  // "Fill as planned" for the whole workout. An exercise whose weight nobody knows is asked about, one after the other, and then the workout finishes by itself.
  const lacking = (s) => s.exercises.filter((x) => !W.isDone(x) && (x.cardio ? !x.cardio.minutes : x.sets.length && !isBody(exOf(x)) && !work(x).some((t) => t.w != null) && (x.target || {}).w == null));
  const fillAll = () => {
    const s = S(); UI.closeSheet(); if (warmOpen(s)) App.routines.asPlanned(s); s.exercises.forEach((x) => { if (!x.cardio) { if (!W.isDone(x)) fill(x); } else if (!x.cardio.done && x.cardio.minutes) { W.cardioCalc(x.cardio); x.cardio.done = true; } }); V.j = null; V.fill = false;
    const i = s.exercises.findIndex((x) => !W.isDone(x) && (x.cardio || x.sets.length)); if (i < 0) { end(); return; } App.live.now(); if (i !== V.at) W.to(i); V.fill = true; openPad(s.exercises[i].cardio ? 'minutes' : 'w');
  };
  App.actions['wk-fill-out'] = () => { const x = here(); if (!x) return; UI.haptic(); V.pad = null; if (x.cardio) S().exercises.splice(V.at, 1); else x.sets = x.sets.filter((t) => t.done); fillAll(); };
  // the last question before a workout closes: the warm-up he did and never ticked
  const end = async () => { const s = S(), q = App.routines.missed(s); if (q && App.hasWork(s)) { const yes = await UI.confirm(q.title, h(q.sub), 'Yes, count it', false, 'No'); if (S() !== s) return; App.routines.answer(s, yes); } finish(); };
  let kept = null; // the workout as it was before Finish dropped the open sets, for "Open it again"
  const finish = () => {
    const s = S(); kept = { id: s.id, json: JSON.stringify(s) }; s.exercises.forEach((x) => { if (x.cardio) delete x.cardio.typed; }); UI.timer.unlock(); const done = App.finishSession(s); forget(); UI.haptic(true); App.finishPage(done.id);
    setTimeout(() => { if (App.tab === 'workout' && !S()) App.go('today'); }, 420); // Today waits underneath once the page has slid over
  };

  // ---------- touch ----------
  // Steppers and the number pad act when the finger lands, not when it lifts. Holding a stepper repeats and speeds up.
  let pressed = 0, rep = null;
  const stopRep = () => { if (rep) { clearTimeout(rep.t); rep.b.classList.remove('hit'); rep = null; } };
  const act = (b) => { if (b.dataset.key) press(b.dataset.key); else if (step(b.dataset.f, +b.dataset.step)) UI.haptic(); };
  const down = (e) => {
    const b = e.target.closest('[data-step], [data-key]'); if (!b || b.disabled || e.button > 0) return; e.preventDefault(); pressed = performance.now(); stopRep(); b.classList.add('hit'); setTimeout(() => { if (!rep || rep.b !== b) b.classList.remove('hit'); }, 130); act(b); if (!b.dataset.step) return;
    ['touchend', 'touchcancel'].forEach((n) => b.addEventListener(n, stopRep, { once: true })); // these reach the key even after a redraw has taken it out of the page, unlike pointerup
    const sel = `[data-step="${b.dataset.step}"][data-f="${b.dataset.f}"]`; rep = { b, n: 0, id: e.pointerId, t: setTimeout(function again() { const now = UI.q(sel); if (!rep || !now || now.disabled) { stopRep(); return; } rep.n++; if (!step(now.dataset.f, +now.dataset.step)) { stopRep(); return; } if (rep.n % 2) UI.haptic(); rep.t = setTimeout(again, Math.max(42, 130 - rep.n * 9)); }, 380) };
  };
  // Sideways on the list goes to the next exercise. The figure keeps its own sideways drag, the list its up and down.
  let sw = null;
  const swipeDown = (e) => { sw = e.isPrimary && e.target.closest('#wk-list, .wk-page') && !e.target.closest('[data-step], .seg') && !V.pad && !V.hold ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, on: false } : null; };
  const swipeMove = (e) => {
    if (!sw || e.pointerId !== sw.id) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; if (!sw.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; } if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.4) return; sw.on = true; }
    sw.dx = dx; const el = V.at === 'warm' ? UI.el('wk-page') : UI.el('wk-in'); if (el) el.style.transform = `translateX(${dx * (beside(dx < 0 ? 1 : -1) == null ? 0.16 : 0.5)}px)`;
  };
  const swipeUp = (e) => {
    if (!sw || e.pointerId !== sw.id) return; const q = sw; sw = null; if (!q.on) return; const els = [UI.el('wk-in'), UI.el('wk-page')], fast = Math.abs(q.dx) / (performance.now() - q.t) > 0.45, to = beside(q.dx < 0 ? 1 : -1); swiped = performance.now();
    els.forEach((el) => { if (!el || !el.style.transform) return; const from = el.style.transform; el.style.transform = ''; if (to == null || !(Math.abs(q.dx) > 70 || (fast && Math.abs(q.dx) > 28))) move(el, { transform: from }, 200); }); if (e.type === 'pointerup' && to != null && (Math.abs(q.dx) > 70 || (fast && Math.abs(q.dx) > 28))) W.to(to);
  };
  let swiped = 0;
  // Press and hold a tile, then drag it to another place. Touch events, because only they can stop the strip from scrolling once the tile is lifted.
  const reorder = (el) => {
    let d = null; const GAP = 54; const tiles = () => UI.qa('.wk-tile[data-at]:not([data-at="warm"])', el);
    const place = () => { const dx = d.x1 - d.x + el.scrollLeft - d.s; d.to = Math.max(0, Math.min(d.list.length - 1, d.i + Math.round(dx / GAP))); d.b.style.translate = `${dx}px -4px`; d.list.forEach((b, k) => { if (b !== d.b) b.style.translate = k > d.i && k <= d.to ? `${-GAP}px 0` : k < d.i && k >= d.to ? `${GAP}px 0` : ''; }); };
    const glide = () => { if (!d || !d.on) return; const r = el.getBoundingClientRect(), v = d.x1 < r.left + 34 ? -5 : d.x1 > r.right - 34 ? 5 : 0; if (v) { el.scrollLeft += v; place(); } d.raf = requestAnimationFrame(glide); };
    const end = (drop) => { if (!d) return; clearTimeout(d.t); cancelAnimationFrame(d.raf); const q = d; d = null; if (!q.on) return; el.classList.remove('sorting'); q.b.classList.remove('up'); q.list.forEach((b) => { b.style.translate = ''; }); swiped = performance.now(); if (drop && shift(q.i, q.to)) { el._key = ''; UI.haptic(); App.live.now(); } W.draw(); };
    el.addEventListener('touchstart', (e) => { end(false); const b = e.target.closest('.wk-tile[data-at]:not([data-at="warm"])'); if (!b || e.touches.length > 1) return; const t = e.touches[0]; d = { b, i: +b.dataset.at, to: +b.dataset.at, x: t.clientX, y: t.clientY, x1: t.clientX, s: el.scrollLeft, on: false, list: tiles(), t: setTimeout(() => { if (!d || d.list.length < 2) return; d.on = true; el.classList.add('sorting'); b.classList.add('up'); const sub = UI.el('wk-sub'), x = S().exercises[d.i]; if (sub && x) { sub.textContent = exOf(x).name; sub._html = null; } UI.haptic(true); place(); d.raf = requestAnimationFrame(glide); }, 340) }; }, { passive: true });
    el.addEventListener('touchmove', (e) => { if (!d) return; const t = e.touches[0]; if (!d.on) { if (Math.hypot(t.clientX - d.x, t.clientY - d.y) > 8) end(false); return; } e.preventDefault(); d.x1 = t.clientX; place(); }, { passive: false });
    el.addEventListener('touchend', (e) => { if (d && d.on) e.preventDefault(); end(true); }); el.addEventListener('touchcancel', () => end(false)); el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  // #root outlives every redraw, so these are bound once
  const bind = (root) => {
    if (root.dataset.wk) return; root.dataset.wk = '1'; const on = () => App.tab === 'workout' && !!S();
    root.addEventListener('pointerdown', (e) => { if (!on()) return; swipeDown(e); down(e); }, true); root.addEventListener('pointermove', (e) => { if (sw) swipeMove(e); }, { passive: true });
    ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, (e) => { if (e.target.closest && e.target.closest('[data-step], [data-key]')) pressed = performance.now(); if (rep && e.pointerId === rep.id) stopRep(); if (sw) swipeUp(e); })); window.addEventListener('blur', stopRep); document.addEventListener('visibilitychange', stopRep);
    root.addEventListener('click', (e) => {
      if (!on()) return; if (performance.now() - swiped < 250) { e.stopPropagation(); e.preventDefault(); return; } // the end of a swipe is not a tap
      const b = e.target.closest('[data-step], [data-key]'); if (b) { if (performance.now() - pressed > 500 && !b.disabled) act(b); e.stopPropagation(); return; } // keyboard and VoiceOver send only a click
      if (V.pad && !e.target.closest('#wk-dock, [data-action]')) { closePad(); W.draw(); }
    }, true);
    window.addEventListener('resize', () => { if (on() && !document.documentElement.classList.contains('kb')) { V.fit = ''; W.draw(); } });
  };

  let iv = null, unsub = null;
  W.mount = (root) => {
    bind(root); clearInterval(iv); if (unsub) unsub(); const s = S(); if (!s) return; if (V.id !== s.id) begin(s); resumeHold(s); if (!S()) return; const want = App.params.exId ? s.exercises.map((x) => x.exId).lastIndexOf(App.params.exId) : V.n && s.exercises.length > V.n ? V.n : -1; App.params = {}; V.n = 0; if (want >= 0 && !V.hold && want !== V.at) { settle(); V.at = want; V.j = null; }
    was = UI.timer.active; unsub = UI.timer.sub(onTimer); iv = setInterval(tick, 250); UI.keepAwake(!s.backdated); reorder(UI.el('wk-strip')); W.draw({ first: true });
  };
  // Something about an exercise changed on its page or in Settings: a note or a weight step shows at once, and a new rep range gives the sets still to do a new plan.
  Store.on('profile', () => {
    const s = S(); let any = false; if (s) s.exercises.forEach((x) => {
      const ex = Engine.ex(x.exId), was = x.target && x.target.reps; if (!ex || x.cardio || !was || W.isDone(x)) return; const now = Engine.repRangeFor(ex, pr()); if (now[0] === was[0] && now[1] === was[1]) return; retarget(s, x); any = true;
    });
    if (any) App.live.save(); W.draw();
  });
  W.leave = () => { clearInterval(iv); iv = null; if (unsub) { unsub(); unsub = null; } stopRep(); if (S()) { closePad(); V.n = S().exercises.length; } V.j = null; }; // V.n: exercises added on another screen come after these

  // ---------- finished ----------
  // Slides over everything when a workout ends. Every animation is placed on one clock (--t), so a redraw when the database answers does not start it again.
  App.finishPage = (id) => {
    const find = () => Store.sessions.find((x) => x.id === id); let s = find(); if (!s) return; const t0 = performance.now(), next = App.nextTime(s), lv = Fig.levels([s]); const t = s.totals || Engine.sessionTotals(s), prs = t.prs || []; const cardio = t.cardioMin && !(s.exercises || []).some((x) => (x.sets || []).some((q) => q.done && !q.routine && !/^From /.test(x.note || '')));
    const week = Store.sessions.filter((q) => q.status === 'done' && q.kind !== 'activity' && Engine.inWeek(q.date, Engine.weekStart(new Date())) && (q.totals || Engine.sessionTotals(q)).sets > 0).length, goal = Engine.weeklyGoal(pr(), Store.sessions); const inWeek = t.sets && Engine.inWeek(s.date, Engine.weekStart(new Date()));
    const holds = (s.exercises || []).flatMap((x) => (x.sets || []).filter((q) => q.done && (q.routine || /^From /.test(x.note || '')))), sets = Engine.sessionTotals(s).sets, rounds = s.routine && s.routine.done ? s.routine.roundsDone : 0;
    // cardio on its own gets the same page: its name, the calories and the muscles it used
    const runs = cardio ? s.exercises.filter((x) => x.cardio && x.cardio.minutes) : [], kcal = runs.reduce((a, x) => a + (x.cardio.kcal || 0), 0); runs.forEach((x) => { const e = exOf(x); (e.primary || []).concat(e.secondary || []).forEach((m) => { lv[m] = 2; }); });
    const big1 = sets > 0 ? [sets, `set${sets === 1 ? '' : 's'} done`] : cardio ? [t.cardioMin, `minute${t.cardioMin === 1 ? '' : 's'} done`] : ['', 'Warm-up done'];
    const facts = [cardio ? runs.map((x) => exOf(x).name).join(', ') : t.durationMin ? UI.fmtDur(t.durationMin).replace(' 0m', '') : '', kcal ? `about ${kcal} kcal` : '', sets > 0 && t.cardioMin ? `${t.cardioMin} min cardio` : '', !sets && !cardio && rounds ? `${rounds} round${rounds === 1 ? '' : 's'}` : '', holds.length && holds[0].sec ? `${UI.clock(holds[0].sec)} hold` : '', inWeek ? (week <= goal ? `workout ${week} of ${goal} this week` : `${week} workouts this week`) : s.date === Engine.today() ? '' : UI.fmtDate(s.date)].filter(Boolean).join(' · ');
    const row = ({ ex, did, rec }, n) => { const p = rec.plan[0], up = rec.change === 'up'; return `<button class="li wf-li" data-action="open-ex" data-ex="${h(ex.id)}" data-from="workout" style="--n:${n}">${Fig.thumb(ex, 's44')}<span class="sp"><b>${h(ex.name)}</b><span class="cap clip">did ${h(App.fmtSets(ex, did))}</span></span><span class="wf-w ${up ? 'up' : ''}">${big(ex, { w: p.w, reps: p.reps, sec: p.sec })}${up ? UI.icon('up') : ''}</span></button>`; };
    let typed = null; // the text of the note, kept here because the field is gone as soon as he opens an exercise from this page
    const draw = () => {
      s = find() || s; return `<div class="wf" style="--t:${Math.round(t0 - performance.now())}ms"><header class="stage wf-stage"><div class="wf-figs">${Fig.pair({}, { h: 262 })}<div class="wf-heat">${Fig.pair(lv, { h: 262 })}</div></div><div class="shade"></div><div class="wf-copy"><h1 class="wf-h">${big1[0] === '' ? '' : `<span id="wf-n">${big1[0]}</span> `}${h(big1[1])}</h1><p>${h(facts.charAt(0).toUpperCase() + facts.slice(1))}</p>${prs.length ? `<p class="wf-rec">${UI.icon('trophy')}<span>${prs.length === 1 ? 'Record' : `${prs.length} records`}: ${h(prs.map((p) => p.name).join(', '))}</span></p>` : ''}</div></header>
        ${next.length ? `<div class="sec"><h2>Next time</h2><span class="cap">already set for you</span></div><div class="list">${next.map(row).join('')}</div>` : ''}
        <div class="field wf-note"><label for="wf-note">Note on this workout</label><textarea class="input" id="wf-note" rows="2" placeholder="How did it go?" enterkeyhint="done">${h(typed == null ? s.notes || '' : typed)}</textarea><button class="btn sm q wf-save" data-action="wf-save">Save note</button></div>
        <button class="link center wf-again" data-action="wf-again" data-id="${h(id)}">Not finished? Open it again</button></div><div class="foot-bar"><button class="btn" data-action="wf-done">Done</button></div>`;
    };
    const save = () => { const cur = find(); if (typed == null || !cur || (cur.notes || '') === typed.trim()) return; const doc = Object.assign({}, cur, { notes: typed.trim(), savedAt: Date.now() }); Store.sessions = Store.sessions.map((q) => (q.id === id ? doc : q)); Store.saveSession(doc); };
    const mount = (root) => {
      const n = UI.q('#wf-n', root), to = +big1[0]; if (n && to > 1 && !calm.matches) { const run = () => { const k = Math.min(1, Math.max(0, (performance.now() - t0 - 320) / 800)); if (!n.isConnected) return; n.textContent = Math.max(1, Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(run); }; run(); }
      const a = UI.q('#wf-note', root); growing(a, 76); a.addEventListener('input', () => { typed = a.value; }); a.addEventListener('blur', () => setTimeout(save, 350)); // saving redraws the page: not while he types, and not before the tap that left the field has landed
    };
    // a phone that is locked or switched to another app says only visibilitychange
    const away = () => { if (document.hidden) save(); }; document.addEventListener('visibilitychange', away, true); window.addEventListener('pagehide', save); W.finishNote = save;
    UI.page(draw, { up: true, foot: true, label: 'Workout finished', mount, onClose: () => { document.removeEventListener('visibilitychange', away, true); window.removeEventListener('pagehide', save); save(); W.finishNote = null; kept = null; } });
  };
  App.actions['wf-save'] = () => UI.el('wf-note').blur();
  App.actions['wf-done'] = () => { if (W.finishNote) W.finishNote(); UI.closePage(); };
  App.actions['wf-again'] = (b) => {
    if (W.finishNote) W.finishNote(); const k = kept && kept.id === b.dataset.id ? JSON.parse(kept.json) : null; if (!k) { UI.closePage(); App.reopenSession(b.dataset.id); return; } const now = Store.sessions.find((q) => q.id === k.id); if (now && now.notes) k.notes = now.notes;
    UI.closeAll(); App.live.load(k); Store.sessions = [App.live.session].concat(Store.sessions.filter((q) => q.id !== k.id)); App.live.now(); App.go('workout');
  };
})();
