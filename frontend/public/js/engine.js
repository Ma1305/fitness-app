/* Engine: pure functions for recommendations, progression, programs and stats.
   Numbers here are the "implementation defaults" from the Evidence screen
   (see js/data/evidence.js). All weights are kg. */
(function () {
  const E = (window.Engine = {});
  const KG_PER_LB = 0.45359237;

  E.DEFAULTS = {
    goals: {
      hypertrophy: { compound: [6, 10], isolation: [10, 15], rirCompound: 2, rirIsolation: 1 },
      strength:    { compound: [3, 6],  isolation: [8, 12],  rirCompound: 3, rirIsolation: 2 },
      general:     { compound: [8, 12], isolation: [10, 15], rirCompound: 2, rirIsolation: 1 },
      fatloss:     { compound: [8, 12], isolation: [10, 15], rirCompound: 2, rirIsolation: 1 },
      recomp:      { compound: [6, 10], isolation: [10, 15], rirCompound: 2, rirIsolation: 1 }, // build muscle + lean up: muscle rep ranges, more cardio, core daily
    },
    beginnerRirBonus: 1, // novices: +1 RIR (RIR estimates are unreliable early; Helms 2016)
    // hard sets per exercise by experience (first 2 weeks for beginners use setsStart)
    sets: { beginner: { start: 2, normal: 3 }, intermediate: { start: 3, normal: 3 }, advanced: { start: 3, normal: 4 }, adaptive: { start: 3, normal: 3 } },
    weeklySetsTarget: { beginner: [8, 12], intermediate: [12, 18], advanced: [12, 22], adaptive: [10, 18] }, weeklySetsCeiling: 25, sessionSetsCeiling: 11,
    adaptive: { stallExercisesForDeload: 2, lookbackDays: 14 },
    // strength model (evidence.js "Progression"): each set costs about setFatigue of today's strength; an unlogged effort counts as unknownRir reps left;
    // a poor day is averaged with the one before it (poorDayWeight); a set within planTolerance of the plan leaves the other sets alone; the next set gets lighter
    // only when going to failure would still end underRange reps below the range
    // it never drops by more than maxDrop from one set to the next
    model: { setFatigue: 0.04, unknownRir: 1, poorDayWeight: 0.7, poorDayDays: 21, planTolerance: 0.04, maxRepsOverRange: 6, underRange: 1.5, bigStep: 0.12, maxDrop: 0.35 },
    // largest increase per session (one step is always allowed); doubled when every set had easyRir+ more reps left than asked
    maxUp: { lower: 0.10, upper: 0.05, isolation: 0.05, aboveRange: 0.10, easyRir: 2, newExercise: 0.30, withinSession: 0.10 },
    // timed holds: seconds added when every set went the distance, share of last time in an easy week, no longer than `most` times the range, and for the first time a share of the longest hold for the same muscles
    hold: { step: 5, easy: 0.7, most: 2, first: 0.5 },
    // first weight of a lift never done: this much of what its closest relative says, for reps a little inside the range
    firstTime: { factor: 0.9, repsUp: 2 },
    // time off, counted from the last hard work for the muscle: nothing lost for 3 weeks, week 4 repeats last time, then lighter with one set fewer: [up to days, load factor]
    layoff: { hold: 21, steps: [[28, 1], [56, 0.9], [112, 0.85], [Infinity, 0.8]] },
    // rest (seconds): heavy compounds (<=6 reps) 3 min, moderate compounds 2 min, isolation 60–90 s
    rest: { compoundHeavy: 180, compound: 120, isolation: 90 },
    // smallest load step commonly available: barbell = smallest plate pair (1.25 kg / 2.5 lb a side), dumbbell racks, stack pins;
    // fixedBar = pre-loaded straight and EZ bars, which come in 5 kg / 10 lb steps
    increments: { barbell: { kg: 2.5, lb: 5 }, fixedBar: { kg: 5, lb: 10 }, dumbbell: { kg: 2, lb: 5 }, machine: { kg: 5, lb: 10 }, cable: { kg: 2.5, lb: 5 }, bodyweight: { kg: 2.5, lb: 5 } },
    // deload: pre-planned every N weeks (none in a beginner's first 12 weeks); 1 week, sets -50%, load -10%, RIR 4
    deloadEveryWeeks: 6, deloadDays: 7, deloadSetFactor: 0.5, deloadLoadFactor: 0.9, deloadRir: 4, beginnerNoDeloadWeeks: 12,
    // no progress: this many sessions in a row without more strength, weight or reps, over at least and at most this many days
    stallSessions: 3, stallDays: [7, 70],
    // what to train next: a group counts as recovering under restDays, fully due after fullDays, weighs up to max when it is left out for longer, and is called due from `due` on
    need: { restDays: 2, fullDays: 4, max: 2, due: 0.45 },
    // a plan with this many days a week more than he trains does not fit him; nothing is said after a break of breakDays
    misfit: { days: 1.5, breakDays: 14 },
    // habits: an exercise done in `usual` workouts of the last `days` days counts as his own. One done in the last `soon` days is not asked for again before its turn in the plan; a muscle that lacks fewer
    // than `gap` sets of its weekly goal gets no replacement for it; a day keeps at least `least` lifts besides abs and brings at most `fresh` he has never done. `shy`: so many big barbell lifts taken out, and no new one comes
    habits: { days: 56, usual: 2, soon: 5, gap: 2, least: 3, fresh: 2, shy: 3 },
    // readiness (fatigue management, not "optimised gains"): poor sleep on 2+ nights -> -5% load; very sore -> -1 set and -5%; one bad night -> no change
    sleepLoadFactor: 0.95, soreLoadFactor: 0.95,
    // sport fatigue: weak-evidence heuristic (evidence.js "Sports and other activities"). Dose = min(hours, durationCap) x effort, fading linearly
    // over the variant's recoveryHours; residual >= trim -> sleepLoadFactor and +rirDelta, >= mention -> note only
    sportFatigue: { durationCap: 1.5, effortByIntensity: { light: 0.5, moderate: 0.75, vigorous: 1 }, rpeFull: 8, effortClamp: [0.25, 1.25], recoveryHoursFallback: 48, trim: 0.5, mention: 0.25, rirDelta: 1 },
    // warm-up ramp for the first compound of the session (% of working load x reps), by working-set reps
    warmupHeavy: [[0.5, 5], [0.7, 3], [0.87, 1]], warmupModerate: [[0.5, 8], [0.72, 3]], warmupLight: [[0.65, 4]],
    // cardio: WHO 150–300 min moderate/week; vigorous counts double
    cardioWeeklyMinutes: 150,
    units: 'lb',
    bar: { kg: 20, lb: 45 },
    plates: { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] },
  };

  // ---------- units ----------
  E.toUser = (kg, units) => (units === 'lb' ? kg / KG_PER_LB : kg);
  E.fromUser = (x, units) => (units === 'lb' ? x * KG_PER_LB : x);
  E.fmtW = (kg, units, digits) => {
    if (kg == null || isNaN(kg)) return '—';
    const v = E.toUser(kg, units);
    const r = Math.round(v * 4) / 4;
    return (digits != null ? r.toFixed(digits) : String(+r.toFixed(2))) + ' ' + units;
  };
  E.units = (profile) => (profile && profile.units) || E.DEFAULTS.units;
  E.roundToUserInc = (kg, incUser, units) => {
    const v = E.toUser(kg, units); const r = Math.round(v / incUser) * incUser; return E.fromUser(r, units);
  };
  // plate-loaded bars go up in plate pairs from the empty bar, so a custom barbell step (e.g. 10 lb) steps from the bar: 45, 55, 65 not 50, 60.
  // With the default step the bar is a whole number of steps, so this equals plain rounding.
  E.roundLoad = (kg, incUser, units, barKg) => {
    if (!barKg || kg < barKg - 1e-6) return E.roundToUserInc(kg, incUser, units);
    const b = +E.toUser(barKg, units).toFixed(2); const v = E.toUser(kg, units);
    return E.fromUser(b + Math.round((v - b) / incUser) * incUser, units);
  };
  // the next loadable weight above (dir 1) or below (dir -1)
  E.nextLoad = (kg, dir, incUser, units, barKg) => {
    const b = barKg && kg >= barKg - 1e-6 ? +E.toUser(barKg, units).toFixed(2) : 0; const k = (E.toUser(kg, units) - b) / incUser;
    return E.fromUser(Math.max(0, b + (dir > 0 ? Math.floor(k + 1e-4) + 1 : Math.ceil(k - 1e-4) - 1) * incUser), units);
  };
  // true when the weight reads as a typed number (2 decimals) in the user's unit; false for kg<->lb conversion leftovers
  E.isUserClean = (kg, units) => { const v = E.toUser(kg, units) * 100; return Math.abs(v - Math.round(v)) < 1e-6; };

  // ---------- strength curve ----------
  // How many times the weight used you could lift once, from the reps possible to failure (reps done + reps left): mean of Epley and Brzycki
  // up to 12 reps, which matches the NSCA load chart within 1%, then Epley's slope, because Brzycki runs away. Most reliable up to ~10 reps (Reynolds 2006).
  const mean12 = (r) => (1 + r / 30 + 1 / (1.0278 - 0.0278 * r)) / 2;
  E.repFactor = (r) => (r <= 1 ? 1 : r <= 12 ? mean12(r) : mean12(12) + (r - 12) / 30);
  E.repsAt = (factor) => { let lo = 0, hi = 60; if (factor <= mean12(1)) return factor < 1 ? 0 : 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (E.repFactor(m) < factor) lo = m; else hi = m; } return (lo + hi) / 2; };
  E.e1rm = (w, reps, rir) => (w ? w * E.repFactor((reps || 0) + (rir || 0)) : 0);
  E.weightForReps = (e1, reps, rir) => e1 / E.repFactor((reps || 0) + (rir || 0));

  // ---------- exercise helpers ----------
  let byId = null; // one screen asks thousands of times
  E.ex = (id) => { byId = byId || new Map(window.EXERCISES.map((x) => [x.id, x])); return byId.get(id) || window.EXERCISES_CUSTOM_LOOKUP?.(id) || null; };
  E.isLower = (ex) => ['squat', 'hinge', 'lunge'].includes(ex.movement);
  E.isCompound = (ex) => ex.category === 'compound';
  E.loadType = (ex) => ex.loadType || (ex.equipment === 'cardio' ? 'cardio' : ex.equipment === 'bodyweight' ? 'bodyweight' : ex.equipment);
  const FINER_STEPS = { lb: [5, 2.5], kg: [2.5, 2, 1.25, 1] };
  // equipment types whose smallest step can be set in Settings (settings.steps, stored in kg)
  E.STEP_TYPES = [['barbell', 'Barbell'], ['dumbbell', 'Dumbbell'], ['machine', 'Machine'], ['cable', 'Cable'], ['fixedBar', 'Fixed-weight bar']];
  E.STEP_MAX_KG = 25; // sanity cap, not a research number: anything above is treated as a typo
  E.stepTypeFor = (ex) => { const lt = ex.fixedBar ? 'fixedBar' : E.loadType(ex); return E.DEFAULTS.increments[lt] ? lt : 'machine'; };
  // the Settings step for a type in the user's unit, or null when unset or nonsense
  E.settingsStepUser = (type, profile) => {
    const kg = +(((profile && profile.settings) || {}).steps || {})[type];
    if (!isFinite(kg) || kg <= 0 || kg > E.STEP_MAX_KG) return null;
    return +E.toUser(kg, E.units(profile)).toFixed(2) || null;
  };
  // the step for an exercise: its own setting, the Settings step, then the default, made finer when the logged weights show a finer one (85 lb on a machine means it moves in 5s)
  E.incrementUser = (ex, profile, hist) => {
    const units = E.units(profile);
    const pref = (profile.exPrefs || {})[ex.id] || {};
    if (pref.incrementKg) return +E.toUser(pref.incrementKg, units).toFixed(2);
    if (pref.increment) return pref.increment; // older prefs stored a bare number in the unit active at the time
    // without the small plates a bar cannot go up by the usual step: at least one pair of the smallest he has
    const lt = E.stepTypeFor(ex), plates = lt === 'barbell' && profile.settings && profile.settings.plates; const step = E.settingsStepUser(lt, profile) || Math.max(E.DEFAULTS.increments[lt][units], plates && plates.length ? 2 * Math.min(...plates) : 0);
    if (!hist || lt === 'barbell' || E.settingsStepUser(lt, profile)) return step;
    const used = hist.flatMap((h) => h.sets).filter((t) => t.w && E.isUserClean(t.w, units)).map((t) => E.toUser(t.w, units));
    const fits = (c) => used.every((w) => Math.abs(w / c - Math.round(w / c)) < 1e-4);
    return [step].concat(FINER_STEPS[units].filter((c) => c < step)).find(fits) || step;
  };
  // empty-bar weight (kg) for plate-loaded barbells; 0 for fixed bars and everything else
  E.barKg = (ex, profile) => {
    if (E.loadType(ex) !== 'barbell' || ex.fixedBar) return 0;
    const units = E.units(profile);
    return E.fromUser((profile.settings && +profile.settings.barWeight) || E.DEFAULTS.bar[units], units);
  };
  E.repRangeFor = (ex, profile) => {
    const pref = ((profile.exPrefs || {})[ex.id] || {}).repRange; if (pref) return pref;
    const g = E.DEFAULTS.goals[profile.goal] || E.DEFAULTS.goals.general;
    if (ex.timed) return ex.repRange || [30, 60];
    if (E.loadType(ex) === 'bodyweight') return ex.repRange || g.isolation;
    return E.isCompound(ex) ? (ex.repRange && ex.repRange[0] < g.compound[0] ? ex.repRange : g.compound) : (ex.repRange || g.isolation);
  };
  E.rirFor = (ex, profile) => { const g = E.DEFAULTS.goals[profile.goal] || E.DEFAULTS.goals.general; const base = E.isCompound(ex) ? g.rirCompound : g.rirIsolation; return base + ((profile.experience || 'beginner') === 'beginner' ? E.DEFAULTS.beginnerRirBonus : 0); };
  E.restFor = (ex, settings, profile) => {
    const s = settings || {};
    if (!E.isCompound(ex)) return s.restIsolation || E.DEFAULTS.rest.isolation;
    if (s.restCompound) return s.restCompound;
    const hi = profile ? E.repRangeFor(ex, profile)[1] : 10;
    return hi <= 6 ? E.DEFAULTS.rest.compoundHeavy : E.DEFAULTS.rest.compound;
  };

  // ---------- history ----------
  // Chronological list of past performances for an exercise: [{date, sessionId, sets:[{w,reps,rir,sec}], approx}]
  // untilDate ('YYYY-MM-DD', optional) drops sessions dated after it, so a backdated session only sees its own past.
  // An exercise done twice in one workout is one entry, and only sets in the unit it counts now are read (an own exercise can be switched from reps to seconds).
  E.history = (sessions, exId, excludeSessionId, untilDate) => {
    const out = [], ex = E.ex(exId), counts = (t) => (ex ? (ex.timed ? t.sec : t.reps) || 0 : t.reps || t.sec || 0) > 0;
    for (const s of sessions) {
      if (s.status !== 'done' || s.id === excludeSessionId || (untilDate && s.date > untilDate)) continue; let one = null;
      // the hold of a warm-up routine is not a set of his own
      for (const x of s.exercises || []) {
        if (x.exId !== exId || /^From /.test(x.note || '')) continue; const sets = (x.sets || []).filter((t) => t.done && t.type !== 'warm' && !t.routine && counts(t)); if (!sets.length) continue;
        if (one) one.sets = one.sets.concat(sets); else out.push((one = { date: s.date, at: s.startedAt || s.date, sessionId: s.id, sets, cardio: x.cardio || null, approx: !!s.approx, deload: !!s.deload }));
      }
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  };

  // ---------- strength today ----------
  const M = E.DEFAULTS.model;
  // the load a set really moves: added weight, plus body weight for pull-ups and dips, minus the assistance on assisted machines
  E.effective = (ex, w, bodyKg) => { const body = (ex.inverted || (ex.loadable && E.loadType(ex) === 'bodyweight')) && bodyKg ? bodyKg : 0; return ex.inverted ? (body ? Math.max(1, body - (w || 0)) : 0) : body + (w || 0); };
  // "5+ left" is an open end and people under-rate easy sets, so it counts as 7
  const repsLeft = (t, fallback) => (t.rir == null ? fallback : t.rir >= 5 ? 7 : t.rir);
  // one number for what a session showed: every set corrected for the fatigue of the sets before it, then the mean of the best two.
  // Checked on the owner's own log: it predicts the next first set within 4%, against 9% when only the heaviest set is used.
  E.strength = (ex, h, bodyKg) => {
    const c = h.sets.map((t, j) => (E.effective(ex, t.w, bodyKg) * E.repFactor((t.reps || 0) + (h.approx ? M.unknownRir : repsLeft(t, M.unknownRir)))) / Math.pow(1 - M.setFatigue, j)).sort((a, b) => b - a);
    return c.length > 1 ? (c[0] + c[1]) / 2 : c[0] || 0;
  };
  E.daysBetween = (a, b) => Math.round((E.parse(b) - E.parse(a)) / 864e5);
  E.layoffFactor = (days) => E.DEFAULTS.layoff.steps.find(([d]) => days <= d)[1];
  // days since any of an exercise's main muscles last had two or more hard sets, from any exercise
  E.daysSinceTrained = (ex, sessions, asOf, excludeSessionId) => {
    const mine = new Set((ex.primary || []).map((m) => GROUP[m]).filter(Boolean)); let last = null;
    for (const s of sessions) { if (s.status !== 'done' || s.id === excludeSessionId || s.date > asOf || (last && s.date <= last)) continue; const n = (s.exercises || []).reduce((a, x) => { const e = E.ex(x.exId); return a + (e && (e.primary || []).some((m) => mine.has(GROUP[m])) ? (x.sets || []).filter((t) => t.done && t.type !== 'warm').length : 0); }, 0); if (n >= 2) last = s.date; }
    return last ? E.daysBetween(last, asOf) : Infinity;
  };
  E.easierIsBig = (L, w) => L.pct(w, L.easier(w)) > M.bigStep;
  // everything needed to turn strength into weights and reps for one exercise
  const loader = (ex, profile, hist, bodyKg, range, rir) => {
    const units = E.units(profile), inc = E.incrementUser(ex, profile, hist), bar = E.barKg(ex, profile), [lo, hi] = range; const up = ex.inverted ? -1 : 1;
    const left = (j) => Math.max(0, rir - j); // same reps every set, so the last sets end closer to failure
    const toFail = (c, j, w) => { const l = E.effective(ex, w, bodyKg); return l > 0 ? E.repsAt((c * Math.pow(1 - M.setFatigue, j)) / l) : 0; };
    const reps = (c, j, w) => Math.min(toFail(c, 0, w) - rir, toFail(c, j, w) - left(j));
    const harder = (w) => (ex.inverted && w <= 0 ? null : bar && !w ? bar : E.nextLoad(w, up, inc, units, bar)), easier = (w) => { const v = E.nextLoad(w, -up, inc, units, bar); return bar && w >= bar - 1e-6 && v < bar ? bar : v; };
    return { units, inc, bar, lo, hi, rir, left, toFail, reps, harder, easier, fmt: (w) => (ex.inverted ? (w ? E.fmtW(w, units) + ' of help' : 'no help') : E.loadType(ex) === 'bodyweight' && !(w && ex.equipmentNote === 'other') ? (w ? '+' + E.fmtW(w, units) : 'body weight') : E.fmtW(w, units)), pct: (a, b) => Math.abs(E.effective(ex, b, bodyKg) / E.effective(ex, a, bodyKg) - 1) };
  };
  const effortText = (sets) => { const r = sets.map((t) => t.rir); return r.some((v) => v != null) ? ` (${r.map((v) => (v == null ? '?' : v >= 5 ? '5+' : v)).join('/')} left)` : ''; };
  const setsText = (ex, h, fmt) => {
    const same = h.sets.every((t) => Math.abs((t.w || 0) - (h.sets[0].w || 0)) < 1e-3); const name = (w) => fmt(w || 0);
    return (same ? `${name(h.sets[0].w || 0)} × ${h.sets.map((t) => t.reps).join(', ')}` : h.sets.map((t) => `${name(t.w || 0)} × ${t.reps}`).join(', ')) + effortText(h.sets);
  };
  const list = (a) => (a.every((x) => x === a[0]) ? `${a.length} × ${a[0]}` : a.join(', '));
  const easySets = (n) => Math.max(1, Math.ceil(n * E.DEFAULTS.deloadSetFactor));
  // the longest hold so far in any other timed exercise for the same muscles
  E.longestHold = (ex, sessions) => { const g = E.groupsOf(ex); let best = 0; for (const s of sessions) { if (s.status !== 'done') continue; for (const x of s.exercises || []) { const e = (x.exId !== ex.id || /^From /.test(x.note || '')) && E.ex(x.exId); if (e && e.timed && E.groupsOf(e).some((q) => g.includes(q))) for (const t of x.sets || []) if (t.done && t.sec > best) best = t.sec; } } return best; };

  // ---------- recommendation ----------
  // Extension point: (ex, ctx) => null | { loadFactor, setDelta, rirDelta, note }, ctx = { sessions, profile, date }.
  E.adjusters = [];
  E.ADJUST_MIN_LOAD = 0.85; // design cap, not a research number: stacked adjusters never cut load by more than 15%
  // Returns { weight, targetReps, plan: [{ w, reps, sec }] per set, change: 'new' | 'up' | 'same' | 'down' | 'back' | 'deload', from, rationale, ... }
  // preview: the numbers for some later day, so today's sport and sleep are left out
  E.recommend = ({ ex, sessions, profile, readiness, deload, settings, plannedSets, excludeSessionId, date, bodyKg, preview }) => {
    const asOf = date || E.today(); const exp = profile.experience || 'beginner'; const body = bodyKg || profile.bodyweightKg || null;
    const lt = E.loadType(ex); const all = E.history(sessions, ex.id, excludeSessionId, asOf); const hist = all.filter((h) => !h.deload); if (!hist.length) hist.push(...all); // a deload week says nothing about strength
    const [lo, hi] = E.repRangeFor(ex, profile), rir = E.rirFor(ex, profile); const L = loader(ex, profile, all, body, [lo, hi], rir);
    let n = plannedSets || E.DEFAULTS.sets[exp].normal; const rationale = [], flags = {};
    const R = { isNew: !hist.length, weight: null, targetReps: lo, reps: [lo, hi], rir, sets: n, plan: [], rationale, warmups: [], flags, last: null, change: 'new', from: null, incUser: L.inc, units: L.units, timed: !!ex.timed };
    const done = () => { R.sets = n; if (R.plan.length) { while (R.plan.length < n) R.plan.push(Object.assign({}, R.plan[R.plan.length - 1])); R.plan.length = n; } else R.plan = Array.from({ length: n }, () => ({ w: R.weight, reps: ex.timed ? null : R.targetReps, sec: ex.timed ? R.targetSec : null })); return R; };

    if (lt === 'cardio') { const plan = E.cardioPlan(profile); Object.assign(R, { minutes: plan.minutes, intensity: plan.intensity }); rationale.push(plan.text); return R; }
    if (!hist.length) {
      if (ex.timed) { const best = E.longestHold(ex, sessions); R.targetSec = best ? Math.min(hi, Math.max(lo, Math.round((best * E.DEFAULTS.hold.first) / 5) * 5)) : lo; rationale.push(`First time: hold for ${R.targetSec}s per set with good form; stop the set when form breaks.`); }
      else if (lt === 'bodyweight') { R.weight = 0; rationale.push(`First time: do as many clean reps as you can, leaving about ${rir} in the tank. The next sets and sessions build on that.`); }
      else rationale.push(ex.inverted ? `First time: pick an assistance you could do about ${hi + 3} reps with, then say how many you had left. The app sets the rest.` : `First time: pick a weight you could lift about ${hi + 3} times, do ${lo}–${hi}, then say how many you had left. The app sets the rest.`);
      if (deload) { n = easySets(n); R.rir = Math.max(rir, E.DEFAULTS.deloadRir); R.change = 'deload'; }
      return done();
    }
    const last = hist[hist.length - 1], prev = hist[hist.length - 2]; R.last = last; if (last.approx) flags.approxLast = true;
    const lastText = 'Last time: ' + (ex.timed ? last.sets.map((t) => t.sec + 's').join(', ') : setsText(ex, last, L.fmt)) + '.';
    // --- what is due today: load factor from time off, check-in and sport ---
    const gap = E.daysBetween(last.date, asOf), idle = Math.min(gap, E.daysSinceTrained(ex, sessions, asOf, excludeSessionId)); const layoff = E.layoffFactor(idle), rusty = gap > E.DEFAULTS.layoff.hold; if (layoff < 1) n = Math.max(1, n - 1); let easeF = 1; const notes = [], ago = `${Math.round(gap / 7)} weeks`;
    if (ex.timed) { if (deload) n = easySets(n); return E.recommendHold(R, last, lastText, [lo, hi], n, { deload, layoff, ago: rusty ? ago : '' }, done); }
    if (!deload && !preview && readiness) { const a = E.readinessAdjust(readiness); easeF *= a.loadFactor; if (a.loadFactor < 1) flags.lowReadiness = true; if (a.setDelta) n = Math.max(2, n + a.setDelta); if (a.rirDelta) R.rir = rir + a.rirDelta; notes.push(...a.notes); }
    if (!deload && !preview && E.adjusters.length) {
      const ctx = { sessions: sessions.filter((s) => !s.date || s.date <= asOf), profile, date: asOf }; let lf = 1;
      for (const fn of E.adjusters) { let r = null; try { r = fn(ex, ctx); } catch (e) { console.warn('adjuster', e); } if (!r) continue; flags.adjusted = true; if (r.loadFactor != null) lf *= r.loadFactor; if (r.setDelta) n = Math.max(1, n + r.setDelta); if (r.rirDelta) R.rir += r.rirDelta; if (r.note) notes.push(r.note); }
      easeF *= lf;
    }
    easeF = Math.max(E.ADJUST_MIN_LOAD, easeF);

    // --- strength ---
    let C = E.strength(ex, last, body); const Cp = prev ? E.strength(ex, prev, body) : 0;
    if (prev && C > 0 && Cp > C && E.daysBetween(prev.date, last.date) <= M.poorDayDays) C = C * M.poorDayWeight + Cp * (1 - M.poorDayWeight);
    const known = C > 0;
    const used = [...new Set(last.sets.map((t) => +(t.w || 0).toFixed(6)))].sort((a, b) => (ex.inverted ? a - b : b - a)); // hardest first
    const mid = (n - 1) >> 1; const fits = (w, margin) => L.reps(C, 0, w) >= lo + margin && L.reps(C, mid, w) >= lo - 1 + margin;
    // start from the hardest weight of last time; if its first set would land more than a rep under the range, step down until it fits
    const tidy = (w) => (E.isUserClean(w, L.units) ? w : E.roundLoad(w, L.inc, L.units, L.bar)); // leftovers of kg <-> lb conversion snap to a real weight
    const top = tidy(used[0]); let base = top; const stop = (e, w) => e === w || (ex.inverted ? E.effective(ex, e, body) <= 1 : e <= 0 && lt !== 'bodyweight'); const near = (a, b) => Math.abs(a - b) < 1e-3;
    const topSets = (h) => h.sets.filter((t) => near(tidy(t.w || 0), top)); const could = Math.max(...topSets(last).map((t) => (t.reps || 0) + (last.approx ? M.unknownRir : repsLeft(t, M.unknownRir))));
    // too heavy: no set got within a rep of the range even at full effort, or two sessions in a row fell short of it without getting stronger
    const below = E.easierIsBig(L, top) && last.sets.every((t) => near(tidy(t.w || 0), top)) ? 2 : 1; const stuck = prev && topSets(prev).length > 0 && last.sets.every((t) => (t.reps || 0) < lo) && prev.sets.every((t) => (t.reps || 0) < lo) && known && E.strength(ex, last, body) <= Cp * 1.01;
    if (known && (L.reps(C, 0, top) < lo - below || could < lo - 1 || stuck)) for (let i = 0; i < 60 && (near(base, top) || !fits(base, 0)); i++) { const e = L.easier(base); if (stop(e, base)) break; base = e; }
    const atBase = last.sets.filter((t) => Math.abs(tidy(t.w || 0) - base) < 1e-3); const topReps = atBase.length && atBase.every((t) => (t.reps || 0) >= hi);
    const allTop = topReps && base === top; const prevTop = prev ? prev.sets.filter((t) => Math.abs(tidy(t.w || 0) - base) < 1e-3) : []; const twice = allTop && prevTop.length > 0 && prevTop.every((t) => (t.reps || 0) >= hi);
    const rated = !last.approx && last.sets.every((t) => t.rir != null); const easy = rated && last.sets.every((t) => t.rir >= rir + E.DEFAULTS.maxUp.easyRir);

    // --- up? ---
    const next = L.harder(base); const cls = !E.isCompound(ex) ? 'isolation' : E.isLower(ex) ? 'lower' : 'upper'; let w = base;
    // body weight moves earn added load only at the top of the range; adaptive goes up when the numbers fit, or when every set reached the top and the next step is within reach
    let bare = lt === 'bodyweight' && !base; const ready = bare || exp === 'beginner' ? allTop : exp === 'adaptive' ? true : twice || easy; const big = (c) => L.pct(base, c) > M.bigStep, roomy = (c) => (big(c) ? 0 : 0.25 * (hi - lo)); // land a little inside the range; a big step may land on its bottom
    const slack = (c) => (allTop && !(big(c) && rated) ? -1 : exp === 'adaptive' ? roomy(c) : 0);
    // What the card promises has to come true. goalAt: reps on set 1 at which the next weight fits; earned: he got them (or had no reps left to give at the top of what is asked: full). Without added load every set has to reach the top of the range.
    const goalAt = (c) => Math.ceil(E.repsAt((E.effective(ex, c, body) * E.repFactor(lo + roomy(c) + rir)) / E.effective(ex, base, body)) - rir - 0.3); const first = last.sets[0];
    const earned = known && next != null && !bare && exp === 'adaptive' && base === top && near(tidy(first.w || 0), top) && (last.approx || first.rir == null || first.rir >= rir - 1) && (first.reps || 0) >= Math.max(goalAt(next), lo);
    const full = allTop && known && !bare && next != null && last.sets.length > 1 && last.sets.every((t) => (t.reps || 0) >= hi + M.maxRepsOverRange - 1) && L.reps(C, 0, next) >= lo - 2;
    if (next != null && !rusty && !deload && easeF === 1 && ready) {
      if (known) { const cap = E.DEFAULTS.maxUp[cls] * (exp === 'adaptive' ? 1 : 0.5) * (easy ? 2 : 1); for (let c = next, i = 0; c != null && i < 20; c = L.harder(c), i++) { const limit = L.reps(C, 0, w) > hi ? Math.max(cap, E.DEFAULTS.maxUp.aboveRange) : cap; if (!(fits(c, i ? roomy(c) : slack(c)) || (!i && (earned || full))) || (i && (bare || L.pct(base, c) > limit + 1e-6))) break; w = c; } }
      else if (allTop && (ex.loadable || lt !== 'bodyweight')) w = next;
    }
    if (near(w, top)) { w = base = top; bare = lt === 'bodyweight' && !base; } // stepped down and up again to the old weight: nothing changed
    const lighter = Math.abs(base - top) > 1e-3; const after = L.harder(base), goal = known && after != null ? (bare ? hi : goalAt(after)) : null;
    R.from = top; const straight = last.sets.every((t) => Math.abs(tidy(t.w || 0) - base) < 1e-3); const at = L.fmt;

    if (w !== base) { // more weight: reps come from the strength estimate, not from the bottom of the range
      R.change = 'up'; R.plan = Array.from({ length: n }, (_, j) => ({ w, reps: known ? E.clampReps(L.reps(C, j, w), full ? Math.max(1, lo - 3) : lo, hi) : E.clampReps(last.sets[Math.min(j, last.sets.length - 1)].reps - 2, lo, hi) })); // not known: the first weight ever on a lift done without any
      rationale.push(`${lastText} That is good for about ${R.plan[0].reps} at ${at(w)}, so ${ex.inverted ? 'the assistance comes down' : 'the weight goes up'}${easy ? ' (every set was easy)' : ''}.`);
    } else if (!lighter && !rusty && easeF === 1 && !deload) { // same weight: beat last time, set by set
      R.change = 'same'; const over = Math.max(hi + M.maxRepsOverRange, goal || 0); const cap = exp === 'adaptive' || lt === 'bodyweight' ? ((goal != null && goal > hi) || after == null || (lt === 'bodyweight' && !ex.loadable) ? over : hi) : hi; const src = last.sets;
      const best = Math.max(...src.filter((t) => near(tidy(t.w || 0), base)).map((t) => t.reps + (last.approx ? 1 : repsLeft(t, 1)))) + 1; const bump = (t) => (last.approx || t.rir == null || t.rir >= 1 ? 1 : 0);
      R.plan = Array.from({ length: n }, (_, j) => ({ w, reps: Math.max(1, known ? Math.min(cap, best, Math.round(L.reps(C, j, w))) : src[j] ? Math.max(src[j].reps, Math.min(cap, src[j].reps + bump(src[j]))) : src[src.length - 1].reps) }));
      if (straight) { const k = Math.min(n, src.length), before = src.slice(0, k).reduce((a, t) => a + t.reps, 0); for (let g = 0; g < 12 && R.plan.slice(0, k).reduce((a, t) => a + t.reps, 0) <= before; g++) { const j = R.plan.slice(0, k).reduce((m, t, q) => (t.reps < R.plan[m].reps ? q : m), 0); if (R.plan[j].reps >= Math.max(cap, src[0].reps)) break; R.plan[j].reps++; } }
      // a set more than last time has no number of its own to beat: at most one rep under the set before it
      R.plan.forEach((t, j) => { if (j && j >= src.length) t.reps = Math.max(t.reps, R.plan[j - 1].reps - 1); });
      const reps = R.plan.map((t) => t.reps), under = reps[0] < lo, more = !straight || reps.some((r, j) => !src[j] || r > src[j].reps), dead = lt === 'bodyweight' && !ex.loadable; const step = after != null && known ? L.pct(base, after) : 0;
      const then = under ? ` Build up to ${lo} from here.` : bare && goal != null ? (reps.every((r) => r >= hi) ? ` Do that and it goes to ${L.fmt(after)}.` : ` Get ${hi} on every set and you can add ${E.fmtW(after, L.units)}.`) : goal != null && goal <= reps[0] ? ` Do that and it goes to ${L.fmt(after)}.`
        : goal != null ? (step > M.bigStep && Number.isFinite(step) ? ` The next step (${L.fmt(after)}) is ${Math.round(step * 100)}% ${ex.inverted ? 'harder' : 'more'}, so reps go up first: around ${goal} on set 1.` : ` At about ${goal} on set 1 it goes to ${L.fmt(after)}.`) : (after == null || dead) && reps[0] >= hi ? ' A harder version does more for you now.' : '';
      rationale.push(`${lastText} ${!straight ? `Use ${at(w)} for every set: ${list(reps)}.` : `Same ${ex.inverted ? 'assistance' : lt === 'bodyweight' && !w ? 'exercise' : 'weight'}, ${more ? 'a little more' : 'the same again'}: ${list(reps)}.`}${then}`);
    } else {
      R.change = layoff < 1 ? 'back' : lighter ? 'down' : 'same';
      if (layoff < 1) { let v = ex.inverted ? w : E.roundLoad(w * layoff, L.inc, L.units, L.bar); if (L.bar && w >= L.bar - 1e-6) v = Math.max(L.bar, v); w = Math.min(w, v); }
      R.plan = Array.from({ length: n }, (_, j) => { const t = last.sets[Math.min(j, last.sets.length - 1)]; const model = known ? Math.max(1, Math.round(L.reps(C * layoff, j, w))) : t.reps; return { w, reps: rusty && !lighter && layoff === 1 && straight ? t.reps : E.clampReps(model, Math.min(lo, Math.max(1, t.reps)), hi) }; });
      // not at the top of the range on the first lighter day, unless he already did more at that weight
      if (lighter && layoff === 1) { const had = Math.max(0, ...last.sets.filter((t) => near(tidy(t.w || 0), w)).map((t) => t.reps || 0)); R.plan.forEach((t) => { t.reps = Math.min(t.reps, Math.max(had, Math.round(lo + 0.6 * (hi - lo)))); }); }
      if (layoff < 1) rationale.push(`${lastText} ${ago} since last time, so ${near(w, top) ? 'fewer reps and one set fewer today: ' : `lighter with one set fewer: ${at(w)} for `}${list(R.plan.map((t) => t.reps))}. It climbs back fast.`);
      else if (lighter) rationale.push(`${lastText} ${L.fmt(top)} was too ${ex.inverted ? 'little' : 'heavy'} to reach ${lo} reps, so start at ${L.fmt(w)} for ${list(R.plan.map((t) => t.reps))}.`);
      else rationale.push(rusty ? `${lastText} That was ${ago} ago, so match it first: ${list(R.plan.map((t) => t.reps))}.` : `${lastText}${deload || easeF < 1 ? '' : ' Same weight today.'}`);
    }
    if (last.approx) rationale.push('Last session was logged from memory, so its effort ratings are left out.');

    // --- stall: three sessions in a row without more strength or more reps ---
    const N = E.DEFAULTS.stallSessions;
    if (hist.length > N - 1 && R.change === 'same') {
      const rec = hist.slice(-N); const k = Math.min(...rec.map((h) => h.sets.length)); const v = known ? rec.map((h) => E.strength(ex, Object.assign({}, h, { sets: h.sets.slice(0, k) }), body)) : rec.map((h) => Math.max(...h.sets.map((t) => t.reps || 0)));
      const load = (t) => (t.w || 0) * (ex.inverted ? -1 : 1), hard = (h) => Math.max(...h.sets.map(load)), atHard = (h) => h.sets.slice(0, k).reduce((a, t) => a + (near(load(t), hard(h)) ? t.reps || 0 : 0), 0); const beat = (h) => hard(last) > hard(h) + 1e-3 || (near(hard(last), hard(h)) && atHard(last) > atHard(h)); const [soonest, longest] = E.DEFAULTS.stallDays;
      if (!beat(rec[0]) && !beat(rec[N - 2]) && Math.max(...v.slice(1)) <= v[0] * 1.01 && E.daysBetween(rec[0].date, last.date) >= soonest && E.daysBetween(rec[0].date, asOf) <= longest) { flags.stall = true; rationale.push(`No progress in ${N} sessions. A lighter week, more sleep and food, or a different variation usually gets it moving.`); }
    }

    if (deload) {
      n = easySets(n); w = ex.inverted ? w : E.roundLoad(w * E.DEFAULTS.deloadLoadFactor, L.inc, L.units, L.bar); if (L.bar && base >= L.bar - 1e-6) w = Math.max(L.bar, w); R.rir = Math.max(rir, E.DEFAULTS.deloadRir); R.change = 'deload';
      const calm = known ? Math.round(L.toFail(C, 0, w) - R.rir) : R.plan[0].reps - (R.rir - rir); R.plan = Array.from({ length: n }, () => ({ w, reps: Math.max(1, Math.min(hi, R.plan[0].reps, calm)) })); rationale.push(`Deload week: ${n} set${n > 1 ? 's' : ''}${w ? ' at ' + L.fmt(w) : ''}, leave ${R.rir}+ reps in the tank. Same exercises, lower dose.`);
    } else if (easeF < 1) {
      notes.forEach((t) => rationale.push(t)); let ew = w; if (w && !ex.inverted) { ew = E.roundLoad(w * easeF, L.inc, L.units, L.bar); if (L.bar && w >= L.bar - 1e-6) ew = Math.max(L.bar, ew); if (ew > w) ew = w; }
      if (ew !== w) { rationale.push(`So today: ${L.fmt(ew)} instead of ${L.fmt(w)}.`); R.plan.forEach((t) => { t.w = ew; }); w = ew; R.change = 'down'; }
      else { R.plan.forEach((t) => { t.reps = Math.max(1, t.reps - 1); }); rationale.push('The weight stays, so stop each set one rep sooner today.'); }
    } else notes.forEach((t) => rationale.push(t));

    R.weight = w; done(); R.targetReps = R.plan[0].reps;
    if (settings && settings.warmups) R.warmups = E.warmups(ex, w, profile, { first: settings.firstCompound !== false, targetReps: R.targetReps, bodyKg: body });
    return R;
  };
  E.clampReps = (r, lo, hi) => Math.min(hi, Math.max(lo, Math.round(r)));
  // timed holds: a few seconds more on every set that went the distance; the same again after three weeks away, shorter after four. o: { deload, layoff, ago }
  E.recommendHold = (R, last, lastText, [lo, hi], n, o, done) => {
    const H = E.DEFAULTS.hold, cap = hi * H.most, before = (j) => last.sets[Math.min(j, last.sets.length - 1)].sec || lo, short = o.deload ? H.easy : o.layoff < 1 ? o.layoff : 0; R.weight = last.sets[0].w || null;
    R.plan = Array.from({ length: n }, (_, j) => ({ w: last.sets[Math.min(j, last.sets.length - 1)].w || null, reps: null, sec: short ? Math.max(5, Math.round((before(j) * short) / 5) * 5) : o.ago ? before(j) : Math.min(Math.max(cap, before(j)), Math.max(lo, before(j) + H.step)) }));
    R.targetSec = R.plan[0].sec; R.change = o.deload ? 'deload' : short ? 'back' : 'same'; const secs = list(R.plan.map((p) => p.sec));
    R.rationale.push(o.deload ? `${lastText} Deload week: shorter holds.` : short ? `${lastText} ${o.ago} since last time, so shorter with one set fewer today: ${secs}.` : o.ago ? `${lastText} That was ${o.ago} ago, so match it first: ${secs}.` : `${lastText} ${R.targetSec > (last.sets[0].sec || 0) ? `Add about ${H.step} seconds a set` : 'Hold the same again'}${R.targetSec > hi ? `, or make it harder: past ${hi}s a tougher variation does more than a longer hold` : ''}.`); return done();
  };

  // ---------- between sets ----------
  // Re-plan the sets still to do after set `i` was logged. sets = this exercise's work sets in order; target = { reps: [lo, hi], rir, plan, isNew };
  // locked(k) keeps sets the lifter typed into. Returns { changes: [{ i, w, reps }], kind: 'lighter' | 'heavier' | 'reps', note } or null when the plan stands.
  E.replan = ({ ex, sets, i, target, profile, hist, bodyKg, locked }) => {
    const t = sets[i]; if (!t || !t.reps || ex.timed || !target) return null; const body = bodyKg || profile.bodyweightKg || null; const [lo, hi] = target.reps || E.repRangeFor(ex, profile); const rir = target.rir == null ? E.rirFor(ex, profile) : target.rir;
    const L = loader(ex, profile, (hist || []).concat([{ sets }]), body, [lo, hi], rir); const load = E.effective(ex, t.w, body); const rest = sets.map((_, k) => k).filter((k) => k > i && !sets[k].done && !(locked && locked(k))); if (!rest.length) return null;
    const planned = (target.plan || [])[i]; const samePlan = planned && planned.reps && Math.abs((planned.w || 0) - (t.w || 0)) < 1e-3;
    if (!load) { // body weight unknown: only the reps can move
      const reps = Math.max(1, t.reps - (repsLeft(t, 1) === 0 ? 1 : 0)); const ch = rest.filter((k) => sets[k].reps !== reps && samePlan && Math.abs(t.reps - planned.reps) > 1).map((k) => ({ i: k, w: sets[k].w, reps })); return ch.length ? { changes: ch, kind: 'reps', note: `Next set: aim for ${reps}.` } : null;
    }
    const c = load * E.repFactor(t.reps + repsLeft(t, L.left(i))); // strength shown on this set
    const off = samePlan ? c / (load * E.repFactor(planned.reps + L.left(i))) - 1 : null; const hitsRange = (k) => E.repsAt((c * Math.pow(1 - M.setFatigue, k - i)) / load) >= lo - M.underRange;
    // the plan stands after a set that went as planned; only sets he added on top of it follow from what he has just done
    const plan = target.plan || [], stands = !target.isNew && samePlan && Math.abs(off) < M.planTolerance && hitsRange(rest[0]), open = stands ? rest.filter((k) => k >= plan.length) : rest; if (!open.length) return null;
    const need = (w, k) => E.repsAt((c * Math.pow(1 - M.setFatigue, k - i)) / E.effective(ex, w, body)); const easySet = t.rir != null && t.rir >= rir + E.DEFAULTS.maxUp.easyRir && t.reps >= lo;
    let w = t.w || 0, kind = 'reps';
    if (stands) kind = 'reps';
    else if (!hitsRange(rest[0])) { // the bottom of the range is out of reach even going to failure
      for (let j = 0; j < 40; j++) { const e = L.easier(w); if (e === w || (!ex.inverted && e <= 0 && E.loadType(ex) !== 'bodyweight') || L.pct(t.w || 0, e) > M.maxDrop) break; w = e; if (need(w, rest[0]) - L.left(rest[0]) >= lo) break; } if (w !== (t.w || 0)) kind = 'lighter';
    } else if (t.rir != null && (t.w || ex.inverted) && (target.isNew || easySet || (off != null && off >= M.planTolerance && t.reps >= hi))) {
      const cap = target.isNew ? E.DEFAULTS.maxUp.newExercise : E.DEFAULTS.maxUp.withinSession; for (let v = L.harder(w), j = 0; v != null && j < 40; v = L.harder(v), j++) { if ((j && L.pct(t.w || 0, v) > cap) || need(v, rest[0]) - L.left(rest[0]) < lo + (easySet && !j ? -1 : 0.5)) break; w = v; } if (w !== (t.w || 0)) kind = 'heavier';
    }
    // a set that fell short never lifts a later one above its plan, and a set after one with nothing left is at least a rep shorter
    const asked = (k) => (k < plan.length && plan[k].reps && Math.abs((plan[k].w || 0) - w) < 1e-3 ? plan[k].reps : lo), spent = repsLeft(t, 1) === 0 && Math.abs((t.w || 0) - w) < 1e-3 ? t.reps - 1 : lo;
    const changes = open.map((k) => ({ i: k, w, reps: E.clampReps(need(w, k) - L.left(k), Math.max(1, Math.min(lo, t.reps, asked(k), k < plan.length ? lo : spent)), Math.max(hi, kind === 'reps' ? Math.min(t.reps, hi + M.maxRepsOverRange) : hi)) })).filter((x) => Math.abs((sets[x.i].w == null ? -1 : sets[x.i].w) - x.w) > 1e-3 || sets[x.i].reps !== x.reps);
    if (!changes.length) return null; const name = L.fmt(w); const more = rest.length > 1 ? 'the next sets go' : 'the next set goes';
    return { changes, kind, note: kind === 'lighter' ? `Set ${i + 1} took you to ${t.reps}${repsLeft(t, 1) === 0 ? ' with nothing left' : ''}, so ${more} to ${name} to stay in the ${lo}–${hi} range.` : kind === 'heavier' ? `Set ${i + 1} left room, so ${more} up to ${name}.` : `Next: ${changes.map((x) => x.reps).join(', ')} rep${changes.length === 1 && changes[0].reps === 1 ? '' : 's'}, based on set ${i + 1}.` };
  };

  // ---------- warm-ups ----------
  // Ramp-up sets for the first compound of a session (Abad 2011 / Enes 2025 style). Isolation: none.
  E.warmups = (ex, workKg, profile, opts) => {
    if (!workKg || E.loadType(ex) === 'cardio' || ex.timed || !E.isCompound(ex) || E.loadType(ex) === 'bodyweight') return [];
    const o = opts || {}, body = o.bodyKg || profile.bodyweightKg || null; if (ex.inverted && !body) return []; const units = E.units(profile);
    const incUser = E.incrementUser(ex, profile);
    const bar = E.barKg(ex, profile);
    const reps = o.targetReps || 8;
    let scheme;
    if (!o.first || reps >= 12) scheme = E.DEFAULTS.warmupLight;
    else if (reps <= 5) scheme = E.DEFAULTS.warmupHeavy;
    else scheme = E.DEFAULTS.warmupModerate;
    const out = []; let lastW = -1;
    if (bar && o.first && workKg > bar * 1.5) out.push({ type: 'warm', w: bar, reps: reps <= 5 ? 10 : 8, done: false }), (lastW = bar);
    for (const [pct, r] of scheme) {
      let w = E.roundLoad(ex.inverted ? body - (body - workKg) * pct : workKg * pct, incUser, units, bar); // less load is more help on an assisted machine
      if (bar && w < bar) w = bar;
      if (ex.inverted ? w <= workKg || w >= body : w >= workKg || (lastW > 0 && w - lastW < workKg * 0.1)) continue; // no plate change for a few pounds
      lastW = w; out.push({ type: 'warm', w, reps: r, done: false });
    }
    return out;
  };

  // ---------- plates ----------
  E.plates = (totalKg, profile) => {
    const units = E.units(profile);
    const bar = (profile.settings && +profile.settings.barWeight) || E.DEFAULTS.bar[units];
    const avail = ((profile.settings && profile.settings.plates) || E.DEFAULTS.plates[units]).slice().sort((a, b) => b - a);
    const total = +E.toUser(totalKg, units).toFixed(2);
    let side = (total - bar) / 2; const out = [];
    if (side < -1e-6) return { bar, perSide: [], short: 0, total, units, belowBar: true };
    for (const p of avail) { while (side >= p - 1e-6) { out.push(p); side -= p; } }
    return { bar, perSide: out, short: +side.toFixed(2), total, units, belowBar: false };
  };

  // ---------- cardio ----------
  E.cardioPlan = (profile) => {
    const goal = profile.goal || 'general';
    const map = {
      fatloss: { sessions: 3, minutes: 30, intensity: 'moderate', text: 'Fat-loss goal: 3–4 sessions/week of 25–40 min at a moderate (talking) pace, on off days or after lifting.' },
      general: { sessions: 3, minutes: 25, intensity: 'moderate', text: 'General fitness: 2–3 sessions/week of 20–30 min at a moderate pace; one can be intervals once that feels easy.' },
      hypertrophy: { sessions: 2, minutes: 20, intensity: 'moderate', text: 'Muscle goal: 2 short moderate sessions/week (20–30 min), ideally after lifting or on off days so they do not blunt strength work.' },
      strength: { sessions: 2, minutes: 20, intensity: 'moderate', text: 'Strength goal: 2 easy sessions/week (20–30 min), kept away from heavy leg days where possible.' },
      recomp: { sessions: 3, minutes: 25, intensity: 'moderate', text: 'Build muscle, lean up: 3 sessions/week of 25–30 min at a talking pace (the short incline walk after lifting counts), plus core work in every session. Visible abs come from overall body fat, so pair this with eating a little below maintenance and enough protein; no exercise targets belly fat.' },
    };
    return map[goal] || map.general;
  };
  E.hrMax = (age) => (age ? Math.round(208 - 0.7 * age) : null);
  E.hrZones = (age, restingHr) => {
    const max = E.hrMax(age); if (!max) return null;
    const z = (lo, hi) => (restingHr ? [Math.round(restingHr + (max - restingHr) * lo), Math.round(restingHr + (max - restingHr) * hi)] : [Math.round(max * (lo + 0.1)), Math.round(max * (hi + 0.1))]);
    // HRR-based when resting HR known (ACSM: moderate 40–59% HRR, vigorous 60–89%); otherwise %HRmax approximations.
    return restingHr ? { max, light: z(0.30, 0.39), moderate: z(0.40, 0.59), vigorous: z(0.60, 0.89), basis: 'heart-rate reserve' }
      : { max, light: [Math.round(max * 0.57), Math.round(max * 0.63)], moderate: [Math.round(max * 0.64), Math.round(max * 0.76)], vigorous: [Math.round(max * 0.77), Math.round(max * 0.95)], basis: '% of estimated max HR' };
  };
  // METs: ACSM walking/running equations for the treadmill (speed m/min, grade fraction); 2024 Compendium values for machines.
  const MACHINE_METS = { bike: { moderate: 5.8, vigorous: 8.0 }, rower: { moderate: 5.0, vigorous: 7.5 }, stair: { moderate: 6.0, vigorous: 9.3 }, elliptical: { moderate: 5.0, vigorous: 9.0 }, ...(window.EXTRA_METS || {}) };
  E.cardioMets = ({ mode, speedKmh, incline, running, intensity }) => {
    if (mode === 'treadmill') {
      const spd = speedKmh ? (speedKmh * 1000) / 60 : 0; if (!spd) return null; const g = (incline || 0) / 100;
      const useRun = running || spd > 134; // running equation above ~8 km/h, or when the user is jogging
      const vo2 = useRun ? 0.2 * spd + 0.9 * spd * g + 3.5 : 0.1 * spd + 1.8 * spd * g + 3.5;
      return +(vo2 / 3.5).toFixed(1);
    }
    const m = MACHINE_METS[mode] || MACHINE_METS.elliptical; return m[intensity === 'vigorous' ? 'vigorous' : 'moderate'];
  };
  E.metsIntensity = (mets) => (mets == null ? null : mets >= 6 ? 'vigorous' : mets >= 3 ? 'moderate' : 'light');
  E.cardioKcal = ({ mets, minutes, weightKg }) => (!mets || !minutes || !weightKg ? null : Math.round(((mets * 3.5 * weightKg) / 200) * minutes));
  E.cardioMinutesWeek = (sessions, weekStart) => {
    let mod = 0, vig = 0;
    for (const s of sessions) {
      if (s.status !== 'done' || !E.inWeek(s.date, weekStart)) continue;
      for (const x of s.exercises || []) { if (x.cardio && x.cardio.minutes) { if (x.cardio.intensity === 'vigorous') vig += x.cardio.minutes; else if (x.cardio.intensity !== 'light') mod += x.cardio.minutes; } }
    }
    return { moderate: mod, vigorous: vig, equivalent: mod + vig * 2 };
  };

  // ---------- readiness ----------
  // readiness = { sleep: 'good'|'ok'|'poor'|'none', soreness: 'none'|'mild'|'sore'|'very', energy: 'high'|'ok'|'low' }
  E.readinessAdjust = (r) => {
    const out = { loadFactor: 1, setDelta: 0, rirDelta: 0, notes: [] };
    if (!r) return out;
    if (r.sleep === 'none' || r.sleep === 'poor') { out.loadFactor *= E.DEFAULTS.sleepLoadFactor; out.rirDelta = 1; out.notes.push('Short sleep on consecutive nights blunts multi-joint strength, so loads are 5% lighter and you stop one rep further from failure.'); }
    else if (r.sleep === 'ok') out.notes.push('One rough night barely affects lifting; the plan is unchanged.');
    if (r.soreness === 'very') { out.loadFactor *= E.DEFAULTS.soreLoadFactor; out.setDelta = -1; out.notes.push('Very sore: one fewer set and 5% lighter today, or swap in an unaffected muscle group.'); }
    if (r.energy === 'low' && out.loadFactor === 1) out.notes.push('Low motivation alone is not a reason to lighten the session; start the warm-up and reassess.');
    out.loadFactor = +out.loadFactor.toFixed(3);
    return out;
  };

  // ---------- program generation ----------
  const SLOT = {
    squat: ['back-squat', 'hack-squat', 'leg-press', 'smith-machine-squat', 'goblet-squat', 'bodyweight-squat'],
    squat2: ['leg-press', 'hack-squat', 'front-squat', 'goblet-squat', 'bodyweight-squat'],
    hinge: ['conventional-deadlift', 'trap-bar-deadlift', 'romanian-deadlift', 'dumbbell-romanian-deadlift', 'barbell-hip-thrust', 'kettlebell-swing', 'smith-machine-romanian-deadlift', 'glute-bridge'],
    hingeAcc: ['romanian-deadlift', 'dumbbell-romanian-deadlift', 'seated-leg-curl', 'lying-leg-curl', 'back-extension', 'glute-ham-raise', 'cable-pull-through', 'glute-bridge'],
    lunge: ['bulgarian-split-squat', 'dumbbell-walking-lunge', 'dumbbell-reverse-lunge', 'dumbbell-step-up', 'barbell-lunge', 'smith-machine-bulgarian-split-squat', 'leg-press', 'bodyweight-lunge', 'bodyweight-squat'],
    hpush: ['bench-press', 'dumbbell-bench-press', 'machine-chest-press', 'smith-machine-bench-press', 'dumbbell-floor-press', 'push-up'],
    hpush2: ['incline-dumbbell-press', 'incline-bench-press', 'machine-incline-chest-press', 'smith-machine-incline-press', 'machine-chest-press', 'decline-push-up', 'push-up'],
    vpush: ['overhead-press', 'seated-dumbbell-shoulder-press', 'machine-shoulder-press', 'arnold-press', 'landmine-press', 'incline-dumbbell-press', 'push-up'],
    vpush2: ['seated-dumbbell-shoulder-press', 'machine-shoulder-press', 'arnold-press', 'overhead-press', 'landmine-press', 'push-up'],
    hpull: ['barbell-row', 'chest-supported-dumbbell-row', 'machine-row', 't-bar-row', 'seated-cable-row', 'one-arm-dumbbell-row', 'inverted-row'],
    hpull2: ['seated-cable-row', 'machine-row', 'chest-supported-dumbbell-row', 't-bar-row', 'one-arm-dumbbell-row', 'single-arm-cable-row', 'machine-high-row', 'bent-over-dumbbell-row', 'inverted-row'],
    vpull: ['pull-up', 'lat-pulldown', 'close-grip-lat-pulldown', 'assisted-pull-up-machine', 'chin-up', 'straight-arm-pulldown', 'inverted-row'],
    vpull2: ['lat-pulldown', 'close-grip-lat-pulldown', 'machine-lat-pulldown', 'chin-up', 'assisted-pull-up-machine', 'pull-up', 'straight-arm-pulldown', 'inverted-row'],
    legcurl: ['seated-leg-curl', 'lying-leg-curl', 'nordic-hamstring-curl', 'glute-ham-raise', 'dumbbell-romanian-deadlift', 'glute-bridge'],
    legext: ['leg-extension', 'bulgarian-split-squat', 'dumbbell-step-up', 'goblet-squat', 'bodyweight-squat'],
    sidedelt: ['dumbbell-lateral-raise', 'cable-lateral-raise', 'machine-lateral-raise', 'upright-row'],
    reardelt: ['face-pull', 'reverse-pec-deck', 'cable-rear-delt-fly', 'bent-over-rear-delt-fly', 'chest-supported-dumbbell-row'],
    chestiso: ['pec-deck', 'cable-crossover', 'incline-dumbbell-fly', 'push-up'],
    biceps: ['dumbbell-biceps-curl', 'barbell-curl', 'ez-bar-curl', 'cable-curl', 'hammer-curl', 'chin-up'],
    biceps2: ['hammer-curl', 'incline-dumbbell-curl', 'preacher-curl', 'machine-preacher-curl', 'cable-hammer-curl', 'cable-curl', 'concentration-curl', 'dumbbell-biceps-curl'],
    triceps: ['cable-triceps-pushdown', 'skull-crusher', 'dumbbell-overhead-triceps-extension', 'machine-triceps-extension', 'dip', 'diamond-push-up', 'dumbbell-skull-crusher', 'push-up'],
    triceps2: ['dumbbell-overhead-triceps-extension', 'cable-overhead-triceps-extension', 'skull-crusher', 'cable-triceps-pushdown', 'dip-machine', 'dip', 'diamond-push-up', 'dumbbell-skull-crusher'],
    calves: ['standing-calf-raise', 'seated-calf-raise', 'leg-press-calf-raise', 'dumbbell-calf-raise'],
    abs: ['cable-crunch', 'ab-crunch-machine', 'hanging-knee-raise', 'hanging-leg-raise', 'ab-wheel-rollout', 'decline-crunch', 'plank', 'reverse-crunch', 'dead-bug'],
    abs2: ['plank', 'dead-bug', 'pallof-press', 'lying-leg-raise', 'reverse-crunch', 'side-plank', 'bird-dog', 'cable-woodchop', 'hanging-knee-raise'],
    glute: ['barbell-hip-thrust', 'hip-thrust-machine', 'cable-pull-through', 'cable-glute-kickback', 'glute-kickback-machine', 'glute-bridge', 'hip-abduction-machine'],
  };
  // slots = the core of each day; extra = bonus coverage added only when the session length allows
  const TEMPLATES = {
    fullbody: [
      { name: 'Full Body A', slots: ['squat', 'hpush', 'hpull', 'hingeAcc', 'vpush', 'biceps', 'abs'], extra: ['sidedelt', 'calves', 'chestiso', 'triceps2'] },
      { name: 'Full Body B', slots: ['hinge', 'vpull', 'hpush2', 'lunge', 'sidedelt', 'triceps', 'calves'], extra: ['hpull2', 'biceps2', 'legcurl', 'abs2'] },
    ],
    upperlower: [
      { name: 'Upper A', slots: ['hpush', 'hpull', 'vpush', 'vpull', 'sidedelt', 'biceps', 'triceps'], extra: ['chestiso', 'reardelt', 'biceps2', 'triceps2'] },
      { name: 'Lower A', slots: ['squat', 'hingeAcc', 'lunge', 'legcurl', 'calves', 'abs'], extra: ['legext', 'glute', 'abs2', 'calves'] },
      { name: 'Upper B', slots: ['hpush2', 'vpull2', 'hpull2', 'vpush2', 'reardelt', 'biceps2', 'triceps2'], extra: ['chestiso', 'sidedelt', 'biceps', 'triceps'] },
      { name: 'Lower B', slots: ['hinge', 'squat2', 'legext', 'legcurl', 'calves', 'abs2'], extra: ['lunge', 'glute', 'abs', 'calves'] },
    ],
    five: [
      { name: 'Upper', slots: ['hpush', 'hpull', 'vpush', 'vpull', 'sidedelt', 'biceps', 'triceps'], extra: ['chestiso', 'reardelt', 'biceps2', 'triceps2'] },
      { name: 'Lower', slots: ['squat', 'hingeAcc', 'lunge', 'legcurl', 'calves', 'abs'], extra: ['legext', 'glute', 'abs2', 'calves'] },
      { name: 'Push', slots: ['hpush2', 'vpush2', 'chestiso', 'sidedelt', 'triceps', 'triceps2'], extra: ['hpush', 'sidedelt', 'abs2'] },
      { name: 'Pull', slots: ['hinge', 'vpull2', 'hpull2', 'reardelt', 'biceps', 'biceps2'], extra: ['hpull', 'vpull', 'abs'] },
      { name: 'Legs', slots: ['squat2', 'glute', 'legext', 'legcurl', 'calves', 'abs2'], extra: ['lunge', 'hingeAcc', 'calves'] },
    ],
    ppl: [
      { name: 'Push A', slots: ['hpush', 'vpush', 'hpush2', 'sidedelt', 'chestiso', 'triceps', 'triceps2'], extra: ['sidedelt', 'abs'] },
      { name: 'Pull A', slots: ['hinge', 'vpull', 'hpull', 'hpull2', 'reardelt', 'biceps', 'biceps2'], extra: ['vpull2', 'abs2'] },
      { name: 'Legs A', slots: ['squat', 'hingeAcc', 'lunge', 'legcurl', 'legext', 'calves', 'abs'], extra: ['glute', 'calves'] },
      { name: 'Push B', slots: ['hpush2', 'vpush2', 'hpush', 'chestiso', 'sidedelt', 'triceps2', 'triceps'], extra: ['sidedelt', 'abs2'] },
      { name: 'Pull B', slots: ['vpull2', 'hpull2', 'hpull', 'reardelt', 'biceps2', 'biceps', 'abs2'], extra: ['vpull', 'abs'] },
      { name: 'Legs B', slots: ['squat2', 'glute', 'legext', 'legcurl', 'lunge', 'calves', 'abs2'], extra: ['hingeAcc', 'calves'] },
    ],
  };
  const INJURY_EXCLUDE = {
    'lower-back': ['conventional-deadlift', 'sumo-deadlift', 'good-morning', 'barbell-row', 't-bar-row', 'romanian-deadlift', 'back-squat', 'front-squat', 'overhead-press', 'push-press', 'ab-wheel-rollout', 'barbell-hip-thrust', 'kettlebell-swing', 'superman', 'rack-pull', 'power-clean', 'bent-over-dumbbell-row', 'smith-machine-romanian-deadlift', 'machine-back-extension', 'hip-thrust-machine', 'barbell-lunge', 'dumbbell-side-bend'],
    knees: ['leg-extension', 'dumbbell-walking-lunge', 'bulgarian-split-squat', 'hack-squat', 'dumbbell-step-up', 'dumbbell-reverse-lunge', 'bodyweight-lunge', 'box-jump', 'burpee', 'barbell-lunge', 'lateral-lunge', 'smith-machine-bulgarian-split-squat', 'pendulum-squat'],
    shoulders: ['overhead-press', 'machine-shoulder-press', 'seated-dumbbell-shoulder-press', 'arnold-press', 'push-press', 'behind-the-neck-press', 'dip', 'dip-machine', 'pec-deck', 'incline-bench-press', 'incline-dumbbell-fly', 'dumbbell-pullover', 'cable-crossover', 'smith-machine-shoulder-press', 'seated-barbell-shoulder-press', 'upright-row', 'bench-dip', 'assisted-dip-machine', 'dumbbell-fly', 'decline-dumbbell-fly', 'low-to-high-cable-fly', 'machine-pullover', 'decline-push-up'],
    wrists: ['push-up', 'front-squat', 'dip', 'ab-wheel-rollout', 'burpee', 'dumbbell-floor-press', 'diamond-push-up', 'decline-push-up', 'incline-push-up', 'bench-dip', 'assisted-dip-machine', 'mountain-climber', 'power-clean'],
  };
  E.templateFor = (days) => (days <= 3 ? 'fullbody' : days === 4 ? 'upperlower' : days === 5 ? 'five' : 'ppl');
  // bodyweight moves that need a bar, dip station or wheel; the rest only need a floor
  E.NEEDS_STATION = ['pull-up', 'chin-up', 'dip', 'inverted-row', 'hanging-knee-raise', 'ab-wheel-rollout', 'hanging-leg-raise', 'decline-crunch', 'box-jump', 'nordic-hamstring-curl', 'copenhagen-plank', 'bench-dip'];
  E.equipmentOk = (ex, profile) => {
    const eq = profile.equipment || [];
    if (ex.equipment === 'bodyweight' && !E.NEEDS_STATION.includes(ex.id)) return true;
    if (ex.equipment === 'cardio' && ex.cardio && ex.cardio.free) return true; // outdoors, jump rope, swimming
    return eq.includes(ex.equipment);
  };
  // best stand-in for an exercise with the equipment at hand: same movement first, then same main muscle
  E.alternativeFor = (ex, profile, used) => {
    const all = window.EXERCISES.concat((profile.custom || []));
    const sameMove = (e) => ex.movement !== 'isolation' && e.movement === ex.movement; // "isolation" is not a pattern, so it never counts as a match
    const overlap = (e) => (e.primary || []).filter((m) => (ex.primary || []).includes(m)).length;
    const score = (e) => (sameMove(e) ? 4 : 0) + (e.category === ex.category ? 1 : 0) + overlap(e) * 2;
    const c = all.filter((e) => e.id !== ex.id && e.equipment !== 'cardio' && !used.has(e.id) && E.equipmentOk(e, profile) && !E.excludedByInjury(e.id, profile) && (sameMove(e) || overlap(e) > 0));
    c.sort((a, b) => E.avoids(a.id, profile) - E.avoids(b.id, profile) || score(b) - score(a)); return c[0] || null;
  };
  // Adapt a program day to today's time and equipment. Returns { exercises, swapped:[{from,to}], dropped:[name], trimmed:boolean }
  E.adaptDay = (dayExercises, profile, opts) => {
    const o = opts || {}; const eqProfile = o.equipment ? Object.assign({}, profile, { equipment: o.equipment }) : profile;
    const minutes = o.minutes || null; const used = new Set(dayExercises.filter((x) => { const e = E.ex(x.exId); return e && E.equipmentOk(e, eqProfile); }).map((x) => x.exId)); const out = []; const swapped = []; const dropped = [];
    for (const x of dayExercises) {
      const ex = E.ex(x.exId); if (!ex) continue;
      if (ex.equipment === 'cardio') { if (E.equipmentOk(ex, eqProfile) && !(minutes && minutes < (profile.sessionMinutes || 60))) { out.push(Object.assign({}, x)); used.add(ex.id); } else dropped.push(ex.name); continue; }
      if (E.equipmentOk(ex, eqProfile)) { out.push(Object.assign({}, x)); used.add(ex.id); continue; }
      const alt = (SLOT[x.slot] ? E.pickForSlot(x.slot, eqProfile, used) : null) || E.alternativeFor(ex, eqProfile, used);
      if (alt) { out.push(Object.assign({}, x, { exId: alt.id, swappedFrom: ex.id })); used.add(alt.id); swapped.push({ from: ex.name, to: alt.name }); }
      else dropped.push(ex.name);
    }
    let trimmed = false;
    if (minutes) {
      const lifts = () => out.filter((x) => !x.minutes);
      const over = () => E.estimateMinutes(out, profile.settings, profile, o.pace) > minutes;
      const isIso = (x) => { const e = E.ex(x.exId); return e && !E.isCompound(e); };
      for (let i = out.length - 1; i >= 0 && over(); i--) if (isIso(out[i]) && out[i].sets > 2) { out[i].sets = 2; trimmed = true; }
      while (over() && lifts().length > 3) { const idx = [...out.keys()].reverse().find((i) => isIso(out[i])); if (idx == null) break; dropped.push(E.ex(out[idx].exId).name); out.splice(idx, 1); trimmed = true; }
      for (let i = out.length - 1; i >= 0 && over(); i--) if (!out[i].minutes && out[i].sets > 2) { out[i].sets = 2; trimmed = true; }
      while (over() && lifts().length > 2) { const idx = [...out.keys()].reverse().find((i) => !out[i].minutes); dropped.push(E.ex(out[idx].exId).name); out.splice(idx, 1); trimmed = true; }
    }
    const keptSwaps = swapped.filter((w) => !dropped.includes(w.to)); // a swap that was then dropped for time is just a drop
    const finalDropped = dropped.filter((n) => !swapped.some((w) => w.to === n)).concat(swapped.filter((w) => dropped.includes(w.to)).map((w) => w.from));
    return { exercises: out, swapped: keptSwaps, dropped: [...new Set(finalDropped)], trimmed };
  };
  E.excludedByInjury = (exId, profile) => (profile.injuries || []).some((k) => (INJURY_EXCLUDE[k] || []).includes(exId));
  // the exercises that may stand in a slot now, best first; the ones he takes out of his workouts come last
  E.avoids = (id, profile) => ((profile && profile.avoid) || []).includes(id);
  const allowed = (ex, profile, used) => !!ex && !used.has(ex.id) && E.equipmentOk(ex, profile) && !E.excludedByInjury(ex.id, profile);
  const slotList = (slot, profile, used) => { const c = (SLOT[slot] || []).map((id) => E.ex(id)).filter((ex) => allowed(ex, profile, used)); return c.filter((ex) => !E.avoids(ex.id, profile)).concat(c.filter((ex) => E.avoids(ex.id, profile))); };
  E.pickForSlot = (slot, profile, used) => slotList(slot, profile, used)[0] || null;
  E.estimateMinutes = (dayExercises, settings, profile, pace) => {
    if (pace) return Math.round(pace.start + pace.perSet * dayExercises.reduce((a, d) => { const ex = E.ex(d.exId); return a + (ex && ex.equipment !== 'cardio' ? d.sets : 0); }, 0));
    let min = 5; // general warm-up; cardio finishers are not counted
    for (const d of dayExercises) { const ex = E.ex(d.exId); if (!ex || ex.equipment === 'cardio') continue; const rest = E.restFor(ex, settings, profile) / 60; min += d.sets * (0.75 + rest) + (E.isCompound(ex) ? 2 : 0.5); }
    return Math.round(min);
  };
  E.LEAN_GOALS = ['recomp', 'fatloss'];
  E.generateProgram = (profile) => {
    const days = Math.min(6, Math.max(2, +profile.daysPerWeek || 3));
    const sessionSets = (list) => list.reduce((a, x) => a + (E.ex(x.exId) && E.ex(x.exId).equipment !== 'cardio' ? x.sets : 0), 0);
    const weekVol = {}; const weekHi = E.DEFAULTS.weeklySetsTarget[profile.experience || 'beginner'][1];
    const primaryGroups = (ex) => { const g = new Set(); for (const m of ex.primary || []) if (GROUP[m]) g.add(GROUP[m]); return [...g]; };
    const sessionVol = (list) => { const v = {}; for (const x of list) { const e = E.ex(x.exId); if (e && e.equipment !== 'cardio') E.addVolume(v, e, x.sets); } return v; };
    const key = E.templateFor(days);
    const exp = profile.experience || 'beginner';
    const setsN = E.DEFAULTS.sets[exp].normal;
    const startSets = E.DEFAULTS.sets[exp].start;
    const minutes = +profile.sessionMinutes || 60;
    const out = [];
    for (const t of TEMPLATES[key]) {
      const used = new Set(); const list = [];
      const per = days / TEMPLATES[key].length;
      for (const slot of t.slots) {
        const ex = E.pickForSlot(slot, profile, used); if (!ex) continue;
        used.add(ex.id);
        const isMain = list.length === 0 && E.isCompound(ex);
        list.push({ exId: ex.id, slot, sets: exp === 'advanced' && isMain ? setsN + 1 : setsN, startSets });
      }
      const over = () => E.estimateMinutes(list, profile.settings, profile) > minutes;
      for (let i = list.length - 1; i >= 0 && over(); i--) { const ex = E.ex(list[i].exId); if (!E.isCompound(ex) && list[i].sets > 2) list[i].sets = 2; }
      while (list.length > 4 && over()) { const idx = [...list.keys()].reverse().find((i) => !E.isCompound(E.ex(list[i].exId))); if (idx == null) break; list.splice(idx, 1); }
      while (list.length > 4 && over()) list.pop();
      // long sessions: add bonus coverage while time remains and the session stays under ~26 hard sets (about 10 per muscle)
      for (const x of list) { const e = E.ex(x.exId); if (e) E.addVolume(weekVol, e, x.sets * per); }
      for (const slot of t.extra || []) {
        if (over() || sessionSets(list) + setsN > 26) break;
        const ex = E.pickForSlot(slot, profile, used); if (!ex) continue;
        const trial = list.concat([{ exId: ex.id, slot, sets: setsN, startSets }]);
        if (E.estimateMinutes(trial, profile.settings, profile) > minutes) break;
        // skip if it would push a primary muscle past the weekly target or ~10 sets in this session
        const sv = sessionVol(list); const wv = Object.assign({}, weekVol); E.addVolume(wv, ex, setsN * per);
        if (primaryGroups(ex).some((g) => wv[g] > weekHi || (sv[g] || 0) + setsN > E.DEFAULTS.sessionSetsCeiling - 1)) continue;
        used.add(ex.id); list.push({ exId: ex.id, slot, sets: setsN, startSets, bonus: true }); Object.assign(weekVol, wv);
      }
      if (E.LEAN_GOALS.includes(profile.goal)) {
        // lean-up goals: core work in every session (2 quick sets) and an optional incline walk after lifting
        if (!list.some((x) => { const e = E.ex(x.exId); return e && e.category === 'core'; })) { const core = E.pickForSlot(out.length % 2 ? 'abs2' : 'abs', profile, used); if (core) { used.add(core.id); list.push({ exId: core.id, slot: 'abs', sets: 2, startSets: 2 }); } }
        if ((profile.equipment || []).includes('cardio')) list.push({ exId: 'treadmill-incline-walk', slot: 'cardio', sets: 1, startSets: 1, minutes: 15, optional: true });
      }
      out.push({ name: t.name, exercises: list });
    }
    const cardio = E.cardioPlan(profile);
    return { split: key, daysPerWeek: days, days: out, createdAt: new Date().toISOString(), cycleIndex: 0, weekStart: E.weekStart(new Date()), cardio: { sessions: cardio.sessions, minutes: cardio.minutes, intensity: cardio.intensity } };
  };
  // What each muscle group needs today: hard sets in the last 7 days against the weekly target, and days since it was last trained directly.
  // need 0 = just trained or full, 1 = nothing this week, up to need.max when it has been left out for long. An ordering heuristic, tied to the weekly-sets and frequency evidence.
  E.muscleNeeds = (sessions, profile, date) => {
    const asOf = date || E.today(), from = E.addDays(asOf, -6), N = E.DEFAULTS.need; const target = E.DEFAULTS.weeklySetsTarget[(profile && profile.experience) || 'beginner'][0]; const sets = {}, direct = {}, last = {}, tired = E.sportTired ? E.sportTired(sessions, asOf) : {}; // 0 to 1 for each muscle a game still tires, from activities.js
    for (const s of sessions) { if (s.status !== 'done' || s.kind === 'activity' || s.date > asOf) continue;
      for (const x of s.exercises || []) { const ex = E.ex(x.exId); if (!ex || ex.equipment === 'cardio') continue; const n = (x.sets || []).filter((t) => t.done && t.type !== 'warm').length; if (!n) continue; if (s.date >= from) E.addVolume(sets, ex, n); for (const g of E.groupsOf(ex)) { direct[g] = (direct[g] || 0) + n; if (n >= 2 && (!last[g] || s.date > last[g])) last[g] = s.date; } } }
    return Object.fromEntries(E.MUSCLE_GROUPS.map((g) => { const days = last[g] ? E.daysBetween(last[g], asOf) : null; const gap = Math.max(0, 1 - (sets[g] || 0) / target); const wait = days == null ? N.max : days < N.restDays ? 0 : Math.min(N.max, days / N.fullDays); return [g, { group: g, sets: +(sets[g] || 0).toFixed(1), target, days, ever: !!direct[g], sport: tired[g] || 0, need: +(gap * wait * (1 - (tired[g] || 0))).toFixed(3) }]; }));
  };
  // Which program day fills the biggest gaps. Custom sessions count, because only the muscles matter; ties follow the plan's order.
  E.rankDays = (program, sessions, profile, date) => {
    if (!program || !program.days.length) return []; const needs = E.muscleNeeds(sessions, profile || {}, date); const prevDay = sessions.find((s) => s.status === 'done' && s.dayIndex != null && s.programId === program.createdAt); const follow = prevDay ? (prevDay.dayIndex + 1) % program.days.length : 0;
    return program.days.map((d, i) => { let sum = 0, all = 0; for (const x of d.exercises) { const ex = E.ex(x.exId); if (!ex || ex.equipment === 'cardio') continue; const g = E.groupsOf(ex); if (!g.length) continue; const w = x.sets * (g.every((q) => q === 'core') ? 0.3 : 1); sum += w * (g.reduce((a, q) => a + (needs[q] ? needs[q].need : 0), 0) / g.length); all += w; } return { index: i, name: d.name, score: (all ? sum / all : 0) + (i === follow ? (program.days.length < 3 ? 0.3 : 0.03) : 0) }; }).sort((a, b) => b.score - a.score);
  };
  // ---------- habits ----------
  // How often each lift was done lately and when last: { id: { n, last } }. Sets that belong to a routine do not count.
  const didLifts = (s) => (s.exercises || []).filter((x) => !x.cardio && !/^From /.test(x.note || '') && (x.sets || []).some((t) => t.done && t.type !== 'warm'));
  E.habits = (sessions, date) => {
    const asOf = date || E.today(), from = E.addDays(asOf, -E.DEFAULTS.habits.days), out = {};
    for (const s of sessions) { if (s.status !== 'done' || s.kind === 'activity' || s.date > asOf) continue; for (const id of new Set(didLifts(s).map((x) => x.exId))) { const q = out[id] || (out[id] = { n: 0, last: s.date }); if (s.date > from) q.n += 1; if (s.date > q.last) q.last = s.date; } }
    return out;
  };
  // What an exercise does in a workout. One stands in for another only when size and job are the same.
  const sizeOf = (ex) => (ex.category === 'core' ? 'core' : E.isCompound(ex) ? 'big' : 'small');
  const jobOf = (ex) => {
    const p = ex.primary || [], m = p[0], g = GROUP[m] || null; if (ex.category === 'core') return p.includes('abs') || p.includes('obliques') ? 'core' : m;
    // small lifts must hit the very part, like side or rear shoulder; rows and pull-downs stay apart, and so do deadlifts and hip thrusts
    if (!E.isCompound(ex)) return ['shoulders', 'back', 'glutes'].includes(g) ? m : g; if (/pull/.test(ex.movement)) return ex.movement; return ex.movement === 'hinge' ? (p.includes('hamstrings') || p.includes('lower-back') ? 'hinge' : 'thrust') : g;
  };
  E.sameJob = (a, b) => sizeOf(a) === sizeOf(b) && !!jobOf(a) && jobOf(a) === jobOf(b);
  const bigBar = (id) => { const e = E.ex(id); return !!e && E.isCompound(e) && E.loadType(e) === 'barbell'; };
  // who he is, for the choices below. shy = he took out several big barbell lifts, more than he does: then the app brings no further one by itself
  const manOf = (profile, habits) => { const out = (profile.avoid || []).filter(bigBar).length; return { profile, habits, n: (id) => (habits[id] ? habits[id].n : 0), shy: out >= E.DEFAULTS.habits.shy && out > Object.keys(habits).filter((id) => habits[id].n && bigBar(id)).length }; };
  E.shied = (profile, sessions, date) => { const man = manOf(profile, E.habits(sessions, date)); return man.shy ? window.EXERCISES.filter((e) => bigBar(e.id) && !man.habits[e.id]).map((e) => e.id) : []; };
  const ODD = ['box-jump', 'burpee', 'power-clean', 'kettlebell-swing']; // jumps and swings never stand in for a plain lift
  // His own exercises that could replace this one, the most usual first. wide = after those with the same job also a small lift for a big one, or the other way round, and a row for a pull-down.
  const ownFor = (ex, man, used, wide) => {
    const job = (e) => (E.sameJob(ex, e) ? 0 : 1), first = (ex.primary || [])[0], g = GROUP[first]; const near = (e) => wide && g && g !== 'shoulders' && ex.category !== 'core' && e.category !== 'core' && (g === 'back' || E.isCompound(e) !== E.isCompound(ex)) && GROUP[(e.primary || [])[0]] === g && (e.primary || []).includes(g === 'back' ? 'lats' : first);
    return window.EXERCISES.concat(man.profile.custom || []).filter((e) => e.id !== ex.id && e.equipment !== 'cardio' && man.n(e.id) && !ODD.includes(e.id) && allowed(e, man.profile, used) && !E.avoids(e.id, man.profile) && (!job(e) || near(e))).sort((a, b) => job(a) - job(b) || man.n(b.id) - man.n(a.id) || (man.habits[a.id].last < man.habits[b.id].last ? -1 : 1));
  };
  // Something new for the same job: the slot's own order first, then the closest exercise. Never one he takes out.
  const newFor = (ex, slot, man, used, ok) => {
    const fine = (e) => e && e.id !== ex.id && !ODD.includes(e.id) && !E.avoids(e.id, man.profile) && !(man.shy && bigBar(e.id)) && E.sameJob(ex, e) && (!ok || ok(e)); const s = slotList(slot, man.profile, used).find(fine); if (s) return s;
    const skip = new Set(used); for (let i = 0; i < 12; i++) { const e = E.alternativeFor(ex, man.profile, skip); if (!e) return null; if (fine(e)) return e; skip.add(e.id); } return null;
  };
  // Fits a plan to what he really does: an exercise he takes out goes, and one he has not done makes room for a usual one with the same job (a big lift only for one that is nowhere in the plan yet).
  // Sets and order stay; what he put in himself (own) is left alone. o.took = { exercise he swapped out: what he took instead }; o.fresh = a brand-new plan, where of two of his own the more usual one comes in.
  // Returns { days, changes: [{ day, from, to, sets }] }; to is null when there is nothing to take its place, or a second try was taken out as well, and the day is long enough without it.
  E.fitPlan = (program, profile, sessions, date, o) => {
    const H = E.DEFAULTS.habits, opt = o || {}, man = manOf(profile, E.habits(sessions, date)), usual = (id) => man.n(id) >= H.usual, uses = {}, changes = []; const lift = (x) => { const e = E.ex(x.exId); return !!e && e.equipment !== 'cardio'; };
    const out = (x) => !x.own && (E.avoids(x.exId, profile) || (man.shy && !man.habits[x.exId] && bigBar(x.exId))), stays = (x) => (lift(x) ? x.own || (man.n(x.exId) > 0 && !out(x)) : !out(x)); const count = (id, by) => { uses[id] = (uses[id] || 0) + by; };
    program.days.forEach((d) => d.exercises.forEach((x) => { if (stays(x)) count(x.exId, 1); })); let before = new Set();
    const days = program.days.map((d, i) => {
      const have = new Set(d.exercises.map((x) => x.exId)), list = []; let left = d.exercises.filter(lift).length;
      for (const x of d.exercises) {
        const ex = E.ex(x.exId), put = (to) => { have.delete(x.exId); changes.push({ day: i, from: x.exId, to: to ? to.id : null, sets: x.sets, at: d.exercises.indexOf(x) }); if (!to) return; have.add(to.id); count(to.id, 1); const y = Object.assign({}, x, { exId: to.id }); const tries = (x.tries || 0) + E.avoids(x.exId, profile); if (man.n(to.id) || !tries) delete y.tries; else y.tries = tries; list.push(y); };
        // fewest places in the plan first, so every usual one gets in; abs are the same each time
        const best = (l) => l.sort((a, b) => usual(b.id) - usual(a.id) || (ex.category === 'core' ? 0 : (uses[a.id] || 0) - (uses[b.id] || 0)) || man.n(b.id) - man.n(a.id))[0] || null;
        if (stays(x)) { const more = opt.fresh && lift(x) && !x.own ? best(ownFor(ex, man, have).filter((e) => !uses[e.id] && man.n(e.id) > man.n(x.exId))) : null; if (more) { count(x.exId, -1); put(more); } else list.push(x); continue; }
        if (!lift(x)) { put(null); continue; }
        const gone = out(x), long = left > H.least + 1, took = gone && opt.took && E.ex(opt.took[x.exId]); let to = took && allowed(took, profile, have) && !E.avoids(took.id, profile) && GROUP[(took.primary || [])[0]] === GROUP[(ex.primary || [])[0]] ? took : null;
        to = to || best(ownFor(ex, man, have).filter((e) => gone || (usual(e.id) && !(E.isCompound(ex) && uses[e.id])))); if (gone && !to) to = best(slotList(x.slot, profile, have).filter((e) => usual(e.id) && !E.avoids(e.id, profile))) || (x.tries && long ? null : newFor(ex, x.slot, man, have, (e) => !before.has(e.id)) || newFor(ex, x.slot, man, have));
        if (to) put(to); else if (gone && long) { left -= 1; put(null); } else { list.push(x); count(x.exId, 1); }
      }
      before = new Set(list.map((x) => x.exId)); return Object.assign({}, d, { exercises: list });
    });
    return { days, changes };
  };
  // Planned exercises a finished workout went without: [{ id, open, to }]. open = left open while he went on, otherwise he took it out or swapped it for `to`. What the app itself dropped is not in s.asked.
  E.passedOver = (s) => { if (!s || s.status !== 'done' || !s.asked) return []; const did = new Set((s.exercises || []).filter((x) => (x.cardio && x.cardio.done) || (x.sets || []).some((t) => t.done && t.type !== 'warm')).map((x) => x.exId)); return (s.passed || []).filter((q) => s.asked.includes(q.id) && !did.has(q.id)); };
  // The same for workouts from before the app kept what it asked for: compared with the plan of that time, and only when he put in something of his own instead. Returns ids.
  E.passedBefore = (s, program) => {
    const day = s.status === 'done' && s.dayIndex != null && !s.asked && program && s.programId === program.createdAt ? program.days[s.dayIndex] : null, did = new Set(didLifts(s).map((x) => x.exId)); if (!day || ![...did].some((id) => !day.exercises.some((x) => x.exId === id))) return [];
    const cut = (s.setup && s.setup.dropped) || [], swapped = ((s.setup && s.setup.swapped) || []).map((w) => w.from); return day.exercises.filter((x) => !x.own).map((x) => E.ex(x.exId)).filter((ex) => ex && ex.equipment !== 'cardio' && !did.has(ex.id) && !cut.includes(ex.name) && !swapped.includes(ex.name)).map((ex) => ex.id);
  };
  // A program day as it should be today. An exercise done a few days ago gives way to another of his own for that muscle, or to a new one, or is left out when the muscle gets enough without it;
  // a muscle that worked yesterday rests. Days done in the plan's own order stay as they are. opts: index (of the day in the plan), date.
  // Returns { list, changes: [{ x, from, to, why: 'soon'|'rest'|'full', ago, sport }], early }: x = the planned entry, to null = left out, sport = it rests because of a game, early = muscles to name when another day fits better
  E.dayToday = (day, profile, sessions, opts) => {
    const o = opts || {}, asOf = o.date || E.today(), H = E.DEFAULTS.habits, N = E.DEFAULTS.need, plan = profile.program, most = E.DEFAULTS.weeklySetsTarget[profile.experience || 'beginner'][1]; const man = manOf(profile, E.habits(sessions, asOf)), needs = E.muscleNeeds(sessions, profile, asOf);
    const from = E.addDays(asOf, -7), recent = sessions.filter((s) => s.status === 'done' && s.kind !== 'activity' && s.date > from && s.date <= asOf && didLifts(s).length).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.startedAt || '') < (b.startedAt || '') ? 1 : -1)), ago = (id) => (man.habits[id] ? E.daysBetween(man.habits[id].last, asOf) : null);
    // Too soon: done in the last days, and the plan has not come round to it. The round is counted from the plan day he last did it on; after a workout of his own he waits the full time.
    const D = plan ? plan.days.length : 1, dayOf = (s) => (plan && s && s.dayIndex != null && s.programId === plan.createdAt ? s.dayIndex : null);
    const lately = (id) => { const d = ago(id); if (d == null || d > H.soon) return false; const last = recent.find((s) => didLifts(s).some((x) => x.exId === id)), j = dayOf(last), wait = j != null && o.index != null ? (o.index - j - 1 + D) % D : 99; return d === 0 || recent.filter((s) => s.date > last.date && (D > 2 || dayOf(s) != null)).length < wait; };
    const j0 = dayOf(recent[0]), inOrder = j0 != null && o.index != null && plan.daysPerWeek > 3 && (j0 + 1) % D === o.index;
    // how many days ago each muscle had two hard sets or more of an exercise it is a main muscle of, and its sets as the first one this week. Side and rear shoulder count for themselves.
    const key = (m) => (m === 'side-delts' || m === 'rear-delts' ? m : GROUP[m]), tires = (ex) => new Set((ex.primary || []).flatMap((m) => (m === 'lower-back' && ex.category !== 'core' ? [] : m === 'shoulders' ? ['shoulders', 'side-delts'] : [key(m)])).filter(Boolean)), worked = {}, direct = {};
    for (const s of recent) for (const x of didLifts(s)) { const ex = E.ex(x.exId); if (!ex) continue; const n = x.sets.filter((t) => t.done && t.type !== 'warm').length, d = E.daysBetween(s.date, asOf), k0 = key((ex.primary || [])[0]); if (k0) direct[k0] = (direct[k0] || 0) + n; if (n >= 2) tires(ex).forEach((k) => { if (worked[k] == null || d < worked[k]) worked[k] = d; }); }
    // an exercise rests with its first muscle, a big leg lift with any of the thigh and hip muscles it needs: no deadlift the day after squats
    const THIGH = ['quads', 'hamstrings', 'glutes'], since = (ex) => { const all = (ex.primary || []).map(key), k = E.isCompound(ex) && THIGH.includes(all[0]) ? all.filter((m) => THIGH.includes(m)) : all.slice(0, 1), d = k.map((m) => worked[m]).filter((n) => n != null); return d.length ? Math.min(...d) : null; };
    const played = (ex) => { const g = E.groupsOf(ex); return (E.isCompound(ex) && THIGH.includes(g[0]) ? g.filter((k) => THIGH.includes(k)) : g.slice(0, 1)).some((k) => LEGS.includes(k) && needs[k] && needs[k].sport >= E.DEFAULTS.sportFatigue.trim); }, LEGS = THIGH.concat('calves');
    const items = day.exercises.map((x) => { const ex = E.ex(x.exId); return ex ? { x, ex, g: E.groupsOf(ex)[0], k: key((ex.primary || [])[0]), d: since(ex), lift: ex.equipment !== 'cardio', core: ex.category === 'core', big: E.isCompound(ex) } : null; }).filter(Boolean), lifts = items.filter((q) => q.lift), main = lifts.filter((q) => !q.core);
    lifts.forEach((q) => { const d = worked[q.k]; if (played(q.ex) && !(q.d < N.restDays && q.d != null)) { q.why = 'rest'; q.sport = true; return; } q.why = !inOrder && q.d != null && q.d < N.restDays ? 'rest' : !q.core && lately(q.ex.id) ? 'soon' : !inOrder && d != null && d < N.fullDays && (direct[q.k] || 0) >= most ? 'full' : null; });
    // most of the day still rests: then all of it stays, and the screen says that another day fits better
    let early = []; const stop = (q) => q.why === 'rest' || q.why === 'full', whole = main.length > 0 && (main.filter((q) => !stop(q)).length < Math.min(H.least, main.length) || (main.some((q) => q.big) && !main.some((q) => q.big && !stop(q)))); if (whole) { early = [...new Set(main.filter((q) => q.why === 'rest').map((q) => q.g))].filter(Boolean); main.forEach((q) => { if (stop(q)) { q.why = lately(q.ex.id) ? 'soon' : null; q.sport = false; } }); }
    const now = {}, large = {}, count = (ex, n) => { E.addVolume(now, ex, n); if (E.isCompound(ex)) { const g = E.groupsOf(ex)[0]; large[g] = (large[g] || 0) + n; } }, used = new Set(items.map((q) => q.ex.id)), changes = []; lifts.forEach((q) => { if (!q.why) count(q.ex, q.x.sets); }); let left = main.filter((q) => !stop(q)).length; const fresh = { true: lifts.filter((q) => !q.why && q.big && !q.x.swappedFrom && !man.habits[q.ex.id]).length, false: 0 }, lead = {}; main.forEach((q) => { if (q.big) lead[q.g] = (lead[q.g] || 0) + 1; }); // first-time exercises so far, big and small ones; big lifts the plan has for each muscle
    // does its muscle still need sets: up to the weekly goal while the last ones are fresh, about half of it in this workout once it has fully rested
    const lacks = (q) => { const n = needs[q.g]; if (!n) return true; return n.days != null && n.days < N.fullDays ? n.target - n.sets - (now[q.g] || 0) >= H.gap : n.target / 2 - ((q.big && lead[q.g] > 1 ? large : now)[q.g] || 0) > 1; };
    const note = (q, to) => { q.to = to; q.out = !to; changes.push({ x: q.x, from: q.ex.id, to: to ? to.id : null, why: q.why, ago: q.sport ? null : q.why === 'rest' ? q.d : ago(q.ex.id), sport: !!q.sport }); }, drop = (q) => { if (!q.core) left -= 1; note(q, null); };
    const crowded = (e, q) => { const sum = (g) => items.reduce((a, i) => a + (i.lift && !i.out && i !== q && E.groupsOf(i.to || i.ex).includes(g) ? i.x.sets : 0), 0); return E.groupsOf(e).some((g) => g !== q.g && sum(g) + q.x.sets > E.DEFAULTS.sessionSetsCeiling); };
    const swap = (q, must) => { const own = ownFor(q.ex, man, used, true).find((e) => !lately(e.id) && !(E.isCompound(e) && !q.big && crowded(e, q))), to = own || (fresh[q.big] < H.fresh || (must && ago(q.ex.id) < N.fullDays) ? newFor(q.ex, q.x.slot, man, used, (e) => !lately(e.id)) : null); if (!to && !whole && left > H.least && (!q.big || ago(q.ex.id) < N.fullDays)) { drop(q); return; } count(to || q.ex, q.x.sets); if (!to) return; if (!own) fresh[q.big] += 1; used.add(to.id); note(q, to); };
    items.forEach((q) => { if (q.why && q.why !== 'soon') drop(q); });
    // big lifts choose first; what a muscle does not need is left out, the last small ones first, so the day keeps its big ones
    const spare = [], tired = []; items.filter((q) => q.why === 'soon').sort((a, b) => b.big - a.big).forEach((q) => { if (whole || lacks(q)) swap(q); else spare.push(q); });
    spare.reverse().sort((a, b) => a.big - b.big).forEach((q) => { if (left > H.least) drop(q); else { swap(q, true); if (ago(q.ex.id) < N.fullDays) tired.push(q.g); } }); if (tired.length && !early.length) early = [...new Set(tired)].filter(Boolean);
    { Object.keys(lead).filter((g) => lead[g] > 1 && !main.some((q) => !q.out && E.groupsOf(q.to || q.ex)[0] === g)).forEach((g) => { if (!early.includes(g)) early.push(g); }); if (!early.length && main.some((q) => q.big) && !main.some((q) => !q.out && E.isCompound(q.to || q.ex))) early = Object.keys(lead); }
    const list = items.filter((q) => !q.out).map((q) => (q.to ? Object.assign({}, q.x, { exId: q.to.id, swappedFrom: q.ex.id }) : q.x));
    // a small lift that took the place of a big one moves behind the other big ones
    const rank = (x) => { const e = E.ex(x.exId); return e.equipment === 'cardio' ? 3 : e.category === 'core' ? 2 : E.isCompound(e) ? 0 : 1; }; if (changes.some((c) => c.to && E.isCompound(E.ex(c.from)) !== E.isCompound(E.ex(c.to)))) list.sort((a, b) => rank(a) - rank(b));
    return { list, changes, early };
  };
  // The owner's own pace: minutes before the first set and minutes per set, from sessions logged live; null until there are three
  E.pace = (sessions) => {
    const med = (a) => { const v = a.slice().sort((x, y) => x - y), m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; }; const start = [], per = [];
    for (const s of sessions.filter((q) => q.status === 'done' && q.kind !== 'activity' && !q.backdated && q.startedAt).slice(0, 12)) { const ts = (s.exercises || []).flatMap((x) => (x.exId === 'hollow-hold' ? [] : (x.sets || []).filter((t) => t.done && t.ts).map((t) => +new Date(t.ts)))).sort((a, b) => a - b); if (ts.length < 6) continue; const a = (ts[0] - new Date(s.startedAt)) / 60000, b = (ts[ts.length - 1] - ts[0]) / 60000 / (ts.length - 1); if (a >= 0 && a < 45 && b > 0.5 && b < 12) { start.push(a); per.push(b); } }
    return per.length >= 3 ? { start: med(start), perSet: med(per) } : null;
  };
  const lifted = (s) => s.status === 'done' && s.kind !== 'activity' && E.sessionTotals(s).sets > 0; // a walk or only the warm-up is not a workout with weights
  // Workouts a week over the last four full weeks, and the weekly goal that follows from it (never more than the plan, never under 2)
  E.weeklyRate = (sessions, date) => { const wk = E.weekStart(E.parse(date || E.today())), from = E.addDays(wk, -28); const done = sessions.filter(lifted); const first = done.reduce((a, s) => (s.date < a ? s.date : a), '9999'); const weeks = Math.min(4, Math.max(0, Math.floor(E.daysBetween(E.weekStart(E.parse(first === '9999' ? wk : first)), wk) / 7))); if (weeks < 2) return null; return done.filter((s) => s.date >= from && s.date < wk).length / weeks; };
  E.weeklyGoal = (profile, sessions, date) => { if (profile.weeklyGoal) return profile.weeklyGoal; const plan = Math.max(1, (profile.program && profile.program.daysPerWeek) || profile.daysPerWeek || 3); const r = E.weeklyRate(sessions, date); return r == null ? plan : Math.min(plan, Math.max(2, Math.ceil(r))); };
  // A split made for more days than the owner really trains leaves muscles waiting too long: suggest one that fits
  E.planMismatch = (profile, sessions, date) => { const r = E.weeklyRate(sessions, date), plan = profile.program && profile.program.daysPerWeek, F = E.DEFAULTS.misfit, last = sessions.reduce((a, s) => (lifted(s) && s.date > a ? s.date : a), ''); return r >= 1 && plan && plan - r >= F.days && E.daysBetween(last, date || E.today()) <= F.breakDays ? { rate: +r.toFixed(1), plan, better: Math.max(2, Math.min(plan - 1, Math.ceil(r))) } : null; };
  // Lifts that move far less weight than their relatives with the same equipment and movement: share of the heaviest one's load. Rough estimates, kept low on purpose, because nobody should start too heavy.
  const SHARE = { 'dumbbell-walking-lunge': 0.75, 'dumbbell-reverse-lunge': 0.8, 'dumbbell-step-up': 0.7, 'lying-leg-curl': 0.8, 'smith-machine-squat': 0.35, 'pendulum-squat': 0.35, 'hack-squat': 0.45, 'belt-squat': 0.45, 'seated-leg-press': 0.6, 'front-squat': 0.75, 'conventional-deadlift': 0.75, 'sumo-deadlift': 0.75, 'trap-bar-deadlift': 0.75, 'romanian-deadlift': 0.7, 'incline-bench-press': 0.8, 'close-grip-bench-press': 0.85, 'arnold-press': 0.85, 'good-morning': 0.3, 'power-clean': 0.45, 'kettlebell-swing': 0.5, 'back-extension': 0.12, 'glute-ham-raise': 0.08, 'smith-machine-romanian-deadlift': 0.55, 'dumbbell-squat': 0.6, 'machine-shoulder-press': 0.55, 'smith-machine-shoulder-press': 0.5, 'smith-machine-incline-press': 0.7, 'machine-incline-chest-press': 0.8, 'machine-pullover': 0.7, 'straight-arm-pulldown': 0.4, 'face-pull': 0.35, 'overhead-press': 0.8, 'behind-the-neck-press': 0.8, 'dumbbell-skull-crusher': 0.4, 'dumbbell-triceps-kickback': 0.3, 'incline-dumbbell-curl': 0.8, 'concentration-curl': 0.8, 'spider-curl': 0.8, 'dumbbell-wrist-curl': 0.5, 'reverse-wrist-curl': 0.25 };
  // A starting weight for an exercise never done: the closest lift with the same equipment, 10% lighter. A guess that set 1 corrects.
  E.startHint = (ex, sessions, profile) => {
    if (!ex || ex.timed || ex.inverted || ['bodyweight', 'cardio'].includes(E.loadType(ex))) return null; const g = E.groupsOf(ex);
    const same = (e) => e.id !== ex.id && E.loadType(e) === E.loadType(ex) && !!e.fixedBar === !!ex.fixedBar && !!e.unilateral === !!ex.unilateral && (ex.movement === 'isolation' ? e.movement === 'isolation' && (e.primary || [])[0] === (ex.primary || [])[0] : e.movement === ex.movement) && E.groupsOf(e).some((q) => g.includes(q)); let best = null;
    for (const s of sessions) { if (s.status !== 'done') continue; for (const x of s.exercises || []) { const e = E.ex(x.exId); if (!e || !same(e) || !(x.sets || []).some((t) => t.done && t.w && t.type !== 'warm')) continue; if (!best || s.date > best.date) best = { e, date: s.date }; } }
    if (!best) return null; const h = E.history(sessions, best.e.id); const [lo] = E.repRangeFor(ex, profile); const w = E.weightForReps(E.strength(best.e, h[h.length - 1]) * E.DEFAULTS.firstTime.factor * Math.min(1, (SHARE[ex.id] || 1) / (SHARE[best.e.id] || 1)), lo + E.DEFAULTS.firstTime.repsUp, E.rirFor(ex, profile)); const bar = E.barKg(ex, profile); const v = Math.max(bar, E.roundLoad(w, E.incrementUser(ex, profile), E.units(profile), bar)); return v > 0 ? { w: v, reps: lo + E.DEFAULTS.firstTime.repsUp, from: best.e.name } : null;
  };
  // Names for sessions put together by hand: the two muscle areas with the most sets, in a fixed order
  const AREAS = ['Chest', 'Back', 'Shoulders', 'Legs', 'Biceps', 'Triceps', 'Forearms', 'Abs']; const AREA = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', quads: 'Legs', hamstrings: 'Legs', glutes: 'Legs', calves: 'Legs', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', core: 'Abs' };
  E.GENERIC_NAMES = ['Custom session', 'Custom'];
  E.sessionName = (s) => {
    if (!s || !E.GENERIC_NAMES.includes(s.dayName)) return (s && s.dayName) || 'Workout'; const n = {}; let only = null;
    for (const x of s.exercises || []) { const ex = E.ex(x.exId); if (!ex) continue; if (ex.equipment === 'cardio') { only = only || ex.name; continue; } if (/^From /.test(x.note || '')) continue; const a = AREA[GROUP[(ex.primary || [])[0]]]; const k = (x.sets || []).filter((t) => t.type !== 'warm' && (t.done || s.status === 'active')).length; if (a && k) n[a] = (n[a] || 0) + k; }
    const top = Object.keys(n).sort((a, b) => n[b] - n[a] || AREAS.indexOf(a) - AREAS.indexOf(b)).slice(0, 2).sort((a, b) => AREAS.indexOf(a) - AREAS.indexOf(b)); return top.length ? top.map((a, i) => (i ? a.toLowerCase() : a)).join(' & ') : only || (s.status === 'active' ? 'New workout' : 'Workout');
  };
  // Hard sets per muscle group in one session (fractional), for colouring the body
  E.sessionGroups = (s) => { const v = {}; for (const x of (s && s.exercises) || []) { const ex = E.ex(x.exId); if (!ex || ex.equipment === 'cardio' || /^From /.test(x.note || '')) continue; const n = (x.sets || []).filter((t) => t.done && t.type !== 'warm').length; if (n) E.addVolume(v, ex, n); } return v; };
  // Exercises the owner has done, most recent first: [{ ex, date, best: { w, reps, sec } }]
  E.recentExercises = (sessions) => { const seen = new Map(); for (const s of sessions.filter((q) => q.status === 'done').slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.startedAt || '') < (b.startedAt || '') ? 1 : -1))) for (const x of s.exercises || []) { if (seen.has(x.exId) || /^From /.test(x.note || '')) continue; const ex = E.ex(x.exId); const sets = s.exercises.filter((q) => q.exId === x.exId && !/^From /.test(q.note || '')).flatMap((q) => q.sets || []).filter((t) => t.done && t.type !== 'warm'); if (!ex || (!sets.length && !(x.cardio && x.cardio.minutes))) continue; const help = ex.inverted ? -1 : 1; seen.set(x.exId, { ex, date: s.date, minutes: x.cardio ? x.cardio.minutes : null, best: sets.reduce((a, t) => (!a || (t.w || 0) * help > (a.w || 0) * help || ((t.w || 0) === (a.w || 0) && (t.reps || t.sec || 0) > (a.reps || a.sec || 0)) ? t : a), null) }); } return [...seen.values()]; };
  // How often other exercises were done in the same session as this one: ids, most often first
  E.goesWith = (exId, sessions) => { const n = {}; for (const s of sessions) { if (s.status !== 'done') continue; const ids = (s.exercises || []).filter((x) => (x.sets || []).some((t) => t.done) && !/^From /.test(x.note || '')).map((x) => x.exId); if (!ids.includes(exId)) continue; ids.forEach((id) => { if (id !== exId) n[id] = (n[id] || 0) + 1; }); } return Object.keys(n).sort((a, b) => n[b] - n[a]); };
  // Weekly muscle-set volume from a program (planned) — primary 1, secondary 0.5
  E.programWeeklySets = (program) => {
    const vol = {}; const days = program.days; const per = program.daysPerWeek / days.length;
    for (const d of days) for (const x of d.exercises) { const ex = E.ex(x.exId); if (!ex) continue; E.addVolume(vol, ex, x.sets * per); }
    return E.groupMuscles(vol);
  };
  const GROUP = { chest: 'chest', back: 'back', lats: 'back', 'upper-back': 'back', 'lower-back': 'core', shoulders: 'shoulders', 'front-delts': 'shoulders', 'side-delts': 'shoulders', 'rear-delts': 'shoulders', biceps: 'biceps', triceps: 'triceps', forearms: 'forearms', quads: 'quads', hamstrings: 'hamstrings', glutes: 'glutes', calves: 'calves', abs: 'core', obliques: 'core', 'hip-adductors': 'glutes', 'hip-abductors': 'glutes', 'full-body': null, cardio: null };
  E.MUSCLE_GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core'];
  E.groupsOf = (ex, kind) => [...new Set((ex[kind || 'primary'] || []).map((m) => GROUP[m]).filter(Boolean))];
  // Fractional sets (Pelland 2025): each muscle group counted once per exercise — primary 1, secondary 0.5
  E.addVolume = (vol, ex, n) => {
    const prim = new Set(); const sec = new Set();
    for (const m of ex.primary || []) { const g = GROUP[m]; if (g) prim.add(g); }
    for (const m of ex.secondary || []) { const g = GROUP[m]; if (g && !prim.has(g) && !(g === 'back' && /push/.test(ex.movement))) sec.add(g); } // stabilising a press is not back work
    prim.forEach((g) => { vol[g] = (vol[g] || 0) + n; });
    sec.forEach((g) => { vol[g] = (vol[g] || 0) + n * 0.5; });
  };
  E.groupMuscles = (vol) => E.MUSCLE_GROUPS.map((g) => ({ group: g, sets: +(vol[g] || 0).toFixed(1) }));

  // ---------- dates ----------
  E.today = () => { const d = new Date(); return E.ymd(d); };
  E.ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  E.parse = (ymd) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(y, m - 1, d); };
  E.weekStart = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return E.ymd(x); }; // Monday
  E.addDays = (ymd, n) => { const d = E.parse(ymd); d.setDate(d.getDate() + n); return E.ymd(d); };
  E.inWeek = (ymd, weekStart) => ymd >= weekStart && ymd < E.addDays(weekStart, 7);
  E.weeksBetween = (a, b) => Math.floor(E.daysBetween(a, b) / 7); // whole days first: the day the clocks go forward has only 23 hours

  // ---------- session stats ----------
  E.sessionTotals = (session) => {
    let sets = 0, volume = 0, cardioMin = 0;
    for (const x of session.exercises || []) { for (const t of x.sets || []) { if (t.done && t.type !== 'warm' && !t.routine && !/^From /.test(x.note || '')) { sets++; volume += (t.w || 0) * (t.reps || 0); } } if (x.cardio && x.cardio.minutes) cardioMin += x.cardio.minutes; }
    const dur = session.startedAt && session.endedAt ? Math.round((new Date(session.endedAt) - new Date(session.startedAt)) / 60000) : null;
    return { sets, volume: Math.round(volume), cardioMin, durationMin: dur };
  };
  // Is this set a record against the history (without the current workout)? Body weight and help count: 30 lb of help beats 50 lb of help, and +10 lb x 5 on dips does not beat +5 lb x 12.
  E.isPR = (ex, set, hist, bodyKg) => {
    if (!set.done || !set.reps || set.type === 'warm' || (ex.inverted && !bodyKg)) return null; const all = hist.flatMap((h) => h.sets); const load = (t) => E.effective(ex, t.w, bodyKg);
    if (E.loadType(ex) === 'bodyweight' && !set.w && !(ex.loadable && bodyKg)) { const most = Math.max(0, ...all.map((t) => t.reps || 0)); return most > 0 && set.reps > most ? 'reps' : null; }
    const best = Math.max(0, ...all.map((t) => E.e1rm(load(t), t.reps, 0))); return best > 0 && E.e1rm(load(set), set.reps, 0) > best + 0.01 ? 'e1rm' : null;
  };
  E.streaks = (sessions, program, goal) => {
    const done = sessions.filter((s) => s.status === 'done' && s.kind !== 'activity');
    const planned = goal || Math.max(1, (program && program.daysPerWeek) || 3);
    const weeks = {}; for (const s of done) { const w = E.weekStart(E.parse(s.date)); weeks[w] = (weeks[w] || 0) + 1; }
    let streak = 0; let w = E.weekStart(new Date());
    const thisWeek = weeks[w] || 0;
    if (thisWeek >= Math.min(2, planned)) { streak = 1; w = E.addDays(w, -7); } else w = E.addDays(w, -7);
    while ((weeks[w] || 0) >= Math.min(2, planned)) { streak++; w = E.addDays(w, -7); }
    return { weekStreak: streak, thisWeek, planned, total: done.length };
  };
  E.deloadDue = (program, sessions, profile) => {
    if (!program) return false;
    if (program.deloadUntil && program.deloadUntil >= E.today()) return true;
    if (program.skipDeloadWeek === E.weekStart(new Date())) return false;
    const weeks = E.weeksBetween(program.weekStart, E.today());
    const exp = (profile && profile.experience) || 'beginner';
    if (exp === 'adaptive') { // reactive: two or more lifts of the last two weeks that do not get on
      if (program.lastDeloadWeek && E.daysBetween(program.lastDeloadWeek, E.today()) < 28) return false;
      const since = E.addDays(E.today(), -E.DEFAULTS.adaptive.lookbackDays), ids = new Set(); for (const s of sessions) if (s.status === 'done' && s.date >= since) didLifts(s).forEach((x) => ids.add(x.exId));
      const stuck = [...ids].map(E.ex).filter((ex) => ex && E.recommend({ ex, sessions, profile, preview: true }).flags.stall); return stuck.length >= E.DEFAULTS.adaptive.stallExercisesForDeload;
    }
    if (exp === 'beginner' && weeks < E.DEFAULTS.beginnerNoDeloadWeeks) return false;
    const done = sessions.filter((s) => s.status === 'done' && s.programId === program.createdAt);
    return done.length >= 8 && weeks > 0 && weeks % E.DEFAULTS.deloadEveryWeeks === 0 && program.lastDeloadWeek !== E.weekStart(new Date());
  };
})();
