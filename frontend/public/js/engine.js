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
    // adaptive pace: step multipliers by how easy the last session felt (RIR logged minus target RIR)
    adaptive: { veryEasyMult: 2, easyMult: 1.5, grindRir: -2, stallExercisesForDeload: 2, lookbackDays: 14 },
    // rest (seconds): heavy compounds (<=6 reps) 3 min, moderate compounds 2 min, isolation 60–90 s
    rest: { compoundHeavy: 180, compound: 120, isolation: 90 },
    // smallest load step commonly available: barbell = smallest plate pair (1.25 kg / 2.5 lb a side), dumbbell racks, stack pins;
    // fixedBar = pre-loaded straight and EZ bars, which come in 5 kg / 10 lb steps
    increments: { barbell: { kg: 2.5, lb: 5 }, fixedBar: { kg: 5, lb: 10 }, dumbbell: { kg: 2, lb: 5 }, machine: { kg: 5, lb: 10 }, cable: { kg: 2.5, lb: 5 }, bodyweight: { kg: 2.5, lb: 5 } },
    // progression: % jump when the whole rep range is cleared (min = one increment)
    progressPct: { lowerCompound: 0.05, upperCompound: 0.025, isolation: 0 }, progressCapPct: 0.10, lowerMinIncrements: 2,
    // deload: pre-planned every N weeks (none in a beginner's first 12 weeks); 1 week, sets -50%, load -10%, RIR 4
    deloadEveryWeeks: 6, deloadSetFactor: 0.5, deloadLoadFactor: 0.9, deloadRir: 4, beginnerNoDeloadWeeks: 12, stallSessions: 3,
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
  // true when the weight reads as a typed number (2 decimals) in the user's unit; false for kg<->lb conversion leftovers
  E.isUserClean = (kg, units) => { const v = E.toUser(kg, units) * 100; return Math.abs(v - Math.round(v)) < 1e-6; };

  // ---------- 1RM ----------
  // Mean of Epley and Brzycki; reps counted to failure = reps + RIR. Reliable only up to ~10 total reps (Reynolds 2006).
  E.e1rm = (w, reps, rir) => {
    const r = (reps || 0) + (rir || 0); if (!w || r <= 1) return w || 0;
    const epley = w * (1 + r / 30); const brz = r < 37 ? w / (1.0278 - 0.0278 * r) : epley;
    return (epley + brz) / 2;
  };
  // %1RM for a given number of reps to failure — NSCA training-load chart (Landers 1984), Epley beyond 12.
  const CHART = { 1: 1, 2: 0.95, 3: 0.93, 4: 0.90, 5: 0.87, 6: 0.85, 7: 0.83, 8: 0.80, 9: 0.77, 10: 0.75, 11: 0.725, 12: 0.70 };
  E.pct1rm = (effReps) => { const r = Math.max(1, Math.round(effReps)); return CHART[r] || 1 / (1 + r / 30); };
  E.weightForReps = (e1, reps, rir) => e1 * E.pct1rm((reps || 0) + (rir || 0));
  E.e1rmConfidence = (reps, rir) => { const r = (reps || 0) + (rir || 0); return r <= 5 ? 'high' : r <= 10 ? 'moderate' : 'low'; };

  // ---------- exercise helpers ----------
  E.ex = (id) => window.EXERCISES.find((x) => x.id === id) || window.EXERCISES_CUSTOM_LOOKUP?.(id) || null;
  E.isLower = (ex) => ['squat', 'hinge', 'lunge'].includes(ex.movement);
  E.isCompound = (ex) => ex.category === 'compound';
  E.loadType = (ex) => ex.loadType || (ex.equipment === 'cardio' ? 'cardio' : ex.equipment === 'bodyweight' ? 'bodyweight' : ex.equipment);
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
  E.incrementUser = (ex, profile) => {
    const units = E.units(profile);
    const pref = (profile.exPrefs || {})[ex.id] || {};
    if (pref.incrementKg) return +E.toUser(pref.incrementKg, units).toFixed(2);
    if (pref.increment) return pref.increment; // older prefs stored a bare number in the unit active at the time
    const lt = E.stepTypeFor(ex);
    return E.settingsStepUser(lt, profile) || E.DEFAULTS.increments[lt][units];
  };
  E.incrementKg = (ex, profile) => E.fromUser(E.incrementUser(ex, profile), E.units(profile));
  // empty-bar weight (kg) for plate-loaded barbells; 0 for fixed bars and everything else
  E.barKg = (ex, profile) => {
    if (E.loadType(ex) !== 'barbell' || ex.fixedBar) return 0;
    const units = E.units(profile);
    return E.fromUser((profile.settings && +profile.settings.barWeight) || E.DEFAULTS.bar[units], units);
  };
  E.showPlates = (ex, totalKg, profile) => { const bar = E.barKg(ex, profile); return !!bar && totalKg > bar + 1e-6; };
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
  E.history = (sessions, exId, excludeSessionId, untilDate) => {
    const out = [];
    for (const s of sessions) {
      if (s.status !== 'done' || s.id === excludeSessionId || (untilDate && s.date > untilDate)) continue;
      for (const x of s.exercises || []) {
        if (x.exId !== exId) continue;
        const sets = (x.sets || []).filter((t) => t.done && t.type !== 'warm' && ((t.reps || 0) > 0 || (t.sec || 0) > 0));
        if (sets.length) out.push({ date: s.date, sessionId: s.id, sets, cardio: x.cardio || null, approx: !!s.approx });
      }
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  };
  E.bestE1rm = (hist) => { let best = 0, at = null; for (const h of hist) for (const s of h.sets) { const v = E.e1rm(s.w, s.reps, 0); if (v > best) { best = v; at = { ...s, date: h.date }; } } return { best, at }; };
  E.bestSet = (hist) => { let best = null; for (const h of hist) for (const s of h.sets) { if (!best || s.w > best.w || (s.w === best.w && s.reps > best.reps)) best = { ...s, date: h.date }; } return best; };

  // ---------- recommendation ----------
  // Extension point: (ex, ctx) => null | { loadFactor, setDelta, rirDelta, note }, ctx = { sessions, profile, date }.
  E.adjusters = [];
  E.ADJUST_MIN_LOAD = 0.85; // design cap, not a research number: stacked adjusters never cut load by more than 15%
  E.recommend = ({ ex, sessions, profile, readiness, deload, settings, plannedSets, excludeSessionId, date }) => {
    const asOf = date || E.today();
    const units = E.units(profile);
    const incUser = E.incrementUser(ex, profile);
    const barKg = E.barKg(ex, profile);
    let floorKg = 0; // once the lifter works at or above the empty bar, never suggest less than the bar
    const round = (kg) => Math.max(floorKg, E.roundLoad(kg, incUser, units, barKg));
    const snap = (kg) => (E.isUserClean(kg, units) ? kg : round(kg));
    const [lo, hi] = E.repRangeFor(ex, profile);
    const rir = E.rirFor(ex, profile);
    const exp = profile.experience || 'beginner';
    let sets = plannedSets || E.DEFAULTS.sets[exp].normal;
    const rationale = []; const flags = {};
    const lt = E.loadType(ex);
    const hist = E.history(sessions, ex.id, excludeSessionId, asOf);
    const R = { isNew: !hist.length, weight: null, targetReps: lo, reps: [lo, hi], rir, sets, rationale, warmups: [], flags, last: null, incUser, units, timed: !!ex.timed };

    if (lt === 'cardio') {
      const plan = E.cardioPlan(profile);
      Object.assign(R, { minutes: plan.minutes, intensity: plan.intensity });
      rationale.push(plan.text);
      return R;
    }

    if (!hist.length) {
      if (ex.timed) { R.targetSec = lo; rationale.push(`First time: hold for ${lo}s per set with good form; stop the set when form breaks.`); }
      else if (lt === 'bodyweight') { R.weight = 0; rationale.push(`First time: do as many clean reps as you can, leaving ~${rir} in the tank. The app builds targets from that.`); }
      else rationale.push(`First time on this exercise. Pick a weight you could lift about ${hi + 3} times, log set 1 with how many reps you had left, and the app calibrates the rest.`);
      R.sets = sets; return R;
    }

    const last = hist[hist.length - 1], prev = hist[hist.length - 2];
    R.last = last;
    // effort ratings entered from memory are too unreliable to speed progression up or hold it back
    const approxLast = !!last.approx;
    if (approxLast) flags.approxLast = true;
    const topW = Math.max(...last.sets.map((s) => s.w || 0));
    const top = last.sets.filter((s) => (s.w || 0) >= topW - 0.001);
    const rirs = top.map((s) => s.rir).filter((v) => v != null);
    const minRir = rirs.length ? Math.min(...rirs) : null;
    if (barKg && topW >= barKg - 1e-6) floorKg = barKg;
    let w = snap(topW);

    if (ex.timed) {
      const minSec = Math.min(...top.map((s) => s.sec || 0));
      const maxSec = Math.max(...top.map((s) => s.sec || 0));
      if (minSec >= hi) { R.targetSec = Math.min(hi + 15, maxSec + 15); R.weight = topW; rationale.push(`Held ${minSec}s+ on every set; try ${R.targetSec}s or add load.`); }
      else { R.targetSec = Math.min(hi, minSec + 10); R.weight = topW; rationale.push(`Last: ${top.map((s) => s.sec + 's').join(', ')}. Aim ${R.targetSec}s each set.`); }
      return R;
    }

    const minReps = Math.min(...top.map((s) => s.reps || 0));
    const allHitTop = top.every((s) => (s.reps || 0) >= hi);
    if (ex.inverted) { // assisted machines: the number is assistance, so progress = less weight
      const incA = E.fromUser(incUser, units);
      const aStr = `${E.fmtW(topW, units)} assist × ${top.map((s) => s.reps).join(', ')}`;
      if (allHitTop) { w = Math.max(0, round(topW - incA)); R.targetReps = lo; rationale.push(`Last: ${aStr}. Cleared ${hi} reps, so assistance drops to ${E.fmtW(w, units)}.`); }
      else if (minReps < lo) { w = round(topW + incA); rationale.push(`Last: ${aStr}. Below ${lo} reps; adding a little assistance.`); }
      else { R.targetReps = Math.min(hi, minReps + 1); rationale.push(`Last: ${aStr}. Same assistance; aim for ${R.targetReps} reps.`); }
      R.weight = w; return R;
    }
    const lastStr = `${lt === 'bodyweight' && topW === 0 ? 'BW' : E.fmtW(topW, units)} × ${top.map((s) => s.reps).join(', ')}` + (rirs.length ? ` (${rirs.join('/')} left)` : '');
    const incKg = E.fromUser(incUser, units);
    const pct = E.isCompound(ex) ? (E.isLower(ex) ? E.DEFAULTS.progressPct.lowerCompound : E.DEFAULTS.progressPct.upperCompound) : E.DEFAULTS.progressPct.isolation;

    // 2-for-2 style rule for non-beginners: top of range must be hit in two consecutive sessions at this load (or sets were clearly easy)
    const topOf = (hh) => Math.max(...hh.sets.map((s) => s.w || 0));
    const minRepsAt = (hh, t) => Math.min(...hh.sets.filter((s) => (s.w || 0) >= t - 0.001).map((s) => s.reps || 0));
    const prevTop = prev ? topOf(prev) : null;
    const prevAllTop = (() => { if (!prev) return false; if (Math.abs(prevTop - topW) > 0.001) return false; return prev.sets.filter((s) => (s.w || 0) >= prevTop - 0.001).every((s) => (s.reps || 0) >= hi); })();
    const easy = !approxLast && minRir != null && minRir >= rir + 1;
    const adaptive = exp === 'adaptive'; const A = E.DEFAULTS.adaptive;
    const easyBy = minRir == null ? null : minRir - rir; // positive = easier than the target effort
    // adaptive: a miss right after a load increase within the last 3 sessions means smaller, more cautious steps
    const recentFailedJump = adaptive && (() => { for (let i = Math.max(1, hist.length - 3); i < hist.length; i++) { const t = topOf(hist[i]); if (t > topOf(hist[i - 1]) + 0.001 && minRepsAt(hist[i], t) < lo) return true; } return false; })();
    let jumpMult = 1, hold = false, why = '';
    if (adaptive && allHitTop) {
      if (approxLast) why = 'you hit the range (that session was logged from memory, so a normal step)';
      else if (easyBy != null && easyBy >= 2) { jumpMult = A.veryEasyMult; why = `sets were very easy (${minRir} reps left vs a target of ${rir}), so a bigger step`; }
      else if (easyBy === 1) { jumpMult = A.easyMult; why = `sets were easy (${minRir} reps left vs a target of ${rir}), so a slightly bigger step`; }
      else if (easyBy != null && easyBy <= A.grindRir) { hold = true; why = `you hit the range but it was a grind (${minRir} reps left)`; }
      else why = easyBy == null ? 'you hit the range (log reps left and the pace adapts to how hard it felt)' : 'you hit the range at about the target effort';
      if (recentFailedJump && !hold) { jumpMult = 1; if (!prevAllTop && !(easyBy >= 1)) { hold = true; why = 'you hit the range, but after the recent miss it wants one more clean session first'; } else why += ' (smaller step after the recent miss)'; }
      flags.pace = hold ? 'hold' : jumpMult > 1 ? 'faster' : 'normal';
    }
    const readyToLoad = allHitTop && !hold && (adaptive || exp === 'beginner' || prevAllTop || easy);
    if (readyToLoad) {
      if (lt === 'bodyweight' && topW === 0 && !ex.loadable) { R.targetReps = hi + 2; R.reps = [lo, hi + 2]; rationale.push(`Last: ${lastStr}. You cleared ${hi} reps every set, so push for more reps or move to a harder variation.`); }
      else {
        const minJump = (E.isCompound(ex) && E.isLower(ex) ? incKg * E.DEFAULTS.lowerMinIncrements : incKg) * jumpMult;
        w = round(Math.min(topW * (1 + E.DEFAULTS.progressCapPct), Math.max(topW * (1 + pct * jumpMult), topW + minJump)));
        if (w <= topW) w = round(topW + incKg);
        R.targetReps = lo;
        if (adaptive) rationale.push(`Last: ${lastStr}. Adaptive pace: ${why}. Load goes up to ${E.fmtW(w, units)} and reps reset to ${lo}.`);
        else rationale.push(`Last: ${lastStr}. ${exp === 'beginner' ? 'Every set reached ' + hi : prevAllTop ? 'Top of the range hit two sessions running' : 'Every set reached ' + hi + ' with reps to spare'}, so load goes up to ${E.fmtW(w, units)} and reps reset to ${lo}.`);
      }
    } else if (allHitTop) {
      R.targetReps = hi;
      if (adaptive) rationale.push(`Last: ${lastStr}. Adaptive pace: ${why}; repeat this weight once more, then it goes up.`);
      else rationale.push(`Last: ${lastStr}. Every set hit ${hi}; repeat that once more at this weight (two-for-two rule) and the load goes up.`);
    } else if (minReps < lo) {
      const prevMin = prev ? minRepsAt(prev, prevTop) : null;
      if (prev && Math.abs(prevTop - topW) < 0.001 && prevMin < lo) { w = round(topW * 0.9); rationale.push(`Last: ${lastStr}. Below ${lo} reps twice at this weight, so dropping ~10% to ${E.fmtW(w, units)} to rebuild.`); flags.backoff = true; }
      else if (adaptive && prev && topW > prevTop + 0.001) { w = snap(prevTop); R.targetReps = hi; flags.pace = 'slower'; rationale.push(`Last: ${lastStr}. That jump was too big, so back to ${E.fmtW(w, units)} (which you handled); the next step up will be smaller.`); }
      else { R.targetReps = lo; rationale.push(`Last: ${lastStr}. Keep ${E.fmtW(w, units)} and aim for ${lo}+ on every set.`); }
    } else {
      R.targetReps = Math.min(hi, minReps + 1);
      if (!approxLast && minRir != null && minRir >= rir + 2) { w = round(topW + incKg); R.targetReps = lo; rationale.push(`Last: ${lastStr}. Sets felt easy (${minRir} reps left), so nudging to ${E.fmtW(w, units)}.`); }
      else rationale.push(`Last: ${lastStr}. Same weight; aim for ${R.targetReps} reps per set, then load goes up once every set hits ${hi}.`);
    }

    if (approxLast) rationale.push('Last session was logged from memory, so its effort ratings are treated as approximate.');

    // stall detection: last N sessions at same load without more total reps
    const N = E.DEFAULTS.stallSessions;
    if (hist.length >= N) {
      const recent = hist.slice(-N);
      const tops = recent.map((h) => Math.max(...h.sets.map((s) => s.w || 0)));
      const reps = recent.map((h) => h.sets.reduce((a, s) => a + (s.reps || 0), 0));
      if (tops.every((t) => Math.abs(t - tops[0]) < 0.001) && reps[N - 1] <= reps[0]) { flags.stall = true; rationale.push(`No progress in ${N} sessions. Consider a deload week or swapping to a variation.`); }
    }

    if (deload) { R.sets = Math.max(1, Math.ceil(sets * E.DEFAULTS.deloadSetFactor)); w = round(w * E.DEFAULTS.deloadLoadFactor); R.rir = Math.max(rir, E.DEFAULTS.deloadRir); rationale.push(`Deload week: ${R.sets} set${R.sets > 1 ? 's' : ''} at ${E.fmtW(w, units)}, leave ${R.rir}+ reps in the tank. Same exercises, lower dose.`); }
    else if (readiness) {
      const adj = E.readinessAdjust(readiness);
      if (adj.loadFactor < 1) { w = round(w * adj.loadFactor); flags.lowReadiness = true; }
      if (adj.setDelta) R.sets = Math.max(2, sets + adj.setDelta);
      if (adj.rirDelta) R.rir = rir + adj.rirDelta;
      adj.notes.forEach((n) => rationale.push(n));
    }
    if (!deload && E.adjusters.length) {
      const ctx = { sessions: sessions.filter((s) => !s.date || s.date <= asOf), profile, date: asOf };
      let lf = 1, sd = 0, rd = 0, any = false;
      for (const fn of E.adjusters) {
        let r = null; try { r = fn(ex, ctx); } catch (e) { console.warn('adjuster', e); }
        if (!r) continue;
        any = true;
        if (r.loadFactor != null) lf *= r.loadFactor;
        if (r.setDelta) sd += r.setDelta;
        if (r.rirDelta) rd += r.rirDelta;
        if (r.note) rationale.push(r.note);
      }
      if (any) {
        lf = Math.max(E.ADJUST_MIN_LOAD, lf);
        if (lf !== 1 && w) { const was = w; w = round(w * lf); if (w !== was) rationale.push(`So today: ${E.fmtW(w, units)} instead of ${E.fmtW(was, units)}.`); }
        if (sd) R.sets = Math.max(1, R.sets + sd);
        if (rd) R.rir = R.rir + rd;
        flags.adjusted = true;
      }
    }

    R.weight = w;
    if (settings && settings.warmups) R.warmups = E.warmups(ex, w, profile, { first: settings.firstCompound !== false, targetReps: R.targetReps });
    return R;
  };

  // After the first logged work set on a new exercise, suggest a load for the remaining sets.
  E.calibrate = ({ ex, set, targetReps, rir, profile }) => {
    if (!set || !set.w || !set.reps) return null;
    const e1 = E.e1rm(set.w, set.reps, set.rir == null ? rir : set.rir);
    const bar = E.barKg(ex, profile);
    const w = Math.max(bar && set.w >= bar - 1e-6 ? bar : 0, E.roundLoad(E.weightForReps(e1, targetReps, rir), E.incrementUser(ex, profile), E.units(profile), bar));
    return { weight: w, e1rm: e1 };
  };

  // ---------- warm-ups ----------
  // Ramp-up sets for the first compound of a session (Abad 2011 / Enes 2025 style). Isolation: none.
  E.warmups = (ex, workKg, profile, opts) => {
    if (!workKg || E.loadType(ex) === 'cardio' || ex.timed || !E.isCompound(ex) || E.loadType(ex) === 'bodyweight') return [];
    const o = opts || {}; const units = E.units(profile);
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
      let w = E.roundLoad(workKg * pct, incUser, units, bar);
      if (bar && w < bar) w = bar;
      if (w >= workKg || Math.abs(w - lastW) < 0.001) continue;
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
  E.readinessLabel = (r) => (!r ? '' : E.readinessAdjust(r).loadFactor < 1 ? 'adjusted' : 'normal');

  // ---------- program generation ----------
  const SLOT = {
    squat: ['back-squat', 'hack-squat', 'leg-press', 'smith-machine-squat', 'goblet-squat', 'bodyweight-squat'],
    squat2: ['leg-press', 'hack-squat', 'front-squat', 'goblet-squat', 'bodyweight-squat'],
    hinge: ['conventional-deadlift', 'trap-bar-deadlift', 'romanian-deadlift', 'dumbbell-romanian-deadlift', 'barbell-hip-thrust', 'kettlebell-swing', 'glute-bridge'],
    hingeAcc: ['romanian-deadlift', 'dumbbell-romanian-deadlift', 'seated-leg-curl', 'lying-leg-curl', 'back-extension', 'glute-ham-raise', 'cable-pull-through', 'glute-bridge'],
    lunge: ['bulgarian-split-squat', 'dumbbell-walking-lunge', 'dumbbell-reverse-lunge', 'dumbbell-step-up', 'leg-press', 'bodyweight-lunge', 'bodyweight-squat'],
    hpush: ['bench-press', 'dumbbell-bench-press', 'machine-chest-press', 'smith-machine-bench-press', 'dumbbell-floor-press', 'push-up'],
    hpush2: ['incline-dumbbell-press', 'incline-bench-press', 'machine-incline-chest-press', 'smith-machine-incline-press', 'machine-chest-press', 'push-up'],
    vpush: ['overhead-press', 'seated-dumbbell-shoulder-press', 'machine-shoulder-press', 'arnold-press', 'landmine-press', 'incline-dumbbell-press', 'push-up'],
    vpush2: ['seated-dumbbell-shoulder-press', 'machine-shoulder-press', 'arnold-press', 'overhead-press', 'landmine-press', 'push-up'],
    hpull: ['barbell-row', 'chest-supported-dumbbell-row', 'machine-row', 't-bar-row', 'seated-cable-row', 'one-arm-dumbbell-row', 'inverted-row'],
    hpull2: ['seated-cable-row', 'machine-row', 'chest-supported-dumbbell-row', 't-bar-row', 'one-arm-dumbbell-row', 'inverted-row'],
    vpull: ['pull-up', 'lat-pulldown', 'close-grip-lat-pulldown', 'assisted-pull-up-machine', 'chin-up', 'straight-arm-pulldown', 'inverted-row'],
    vpull2: ['lat-pulldown', 'close-grip-lat-pulldown', 'chin-up', 'assisted-pull-up-machine', 'pull-up', 'straight-arm-pulldown', 'inverted-row'],
    legcurl: ['seated-leg-curl', 'lying-leg-curl', 'nordic-hamstring-curl', 'glute-ham-raise', 'dumbbell-romanian-deadlift', 'glute-bridge'],
    legext: ['leg-extension', 'bulgarian-split-squat', 'dumbbell-step-up', 'goblet-squat', 'bodyweight-squat'],
    sidedelt: ['dumbbell-lateral-raise', 'cable-lateral-raise', 'machine-lateral-raise'],
    reardelt: ['face-pull', 'reverse-pec-deck', 'cable-rear-delt-fly', 'bent-over-rear-delt-fly', 'chest-supported-dumbbell-row'],
    chestiso: ['pec-deck', 'cable-crossover', 'incline-dumbbell-fly', 'push-up'],
    biceps: ['dumbbell-biceps-curl', 'barbell-curl', 'ez-bar-curl', 'cable-curl', 'hammer-curl', 'chin-up'],
    biceps2: ['hammer-curl', 'incline-dumbbell-curl', 'preacher-curl', 'machine-preacher-curl', 'cable-curl', 'concentration-curl', 'dumbbell-biceps-curl'],
    triceps: ['cable-triceps-pushdown', 'skull-crusher', 'dumbbell-overhead-triceps-extension', 'machine-triceps-extension', 'dip', 'push-up'],
    triceps2: ['dumbbell-overhead-triceps-extension', 'cable-overhead-triceps-extension', 'skull-crusher', 'cable-triceps-pushdown', 'dip-machine', 'dip'],
    calves: ['standing-calf-raise', 'seated-calf-raise', 'leg-press-calf-raise'],
    abs: ['cable-crunch', 'ab-crunch-machine', 'hanging-knee-raise', 'hanging-leg-raise', 'ab-wheel-rollout', 'decline-crunch', 'plank', 'reverse-crunch', 'dead-bug'],
    abs2: ['plank', 'dead-bug', 'pallof-press', 'lying-leg-raise', 'reverse-crunch', 'side-plank', 'bird-dog', 'cable-woodchop', 'hanging-knee-raise'],
    glute: ['barbell-hip-thrust', 'cable-pull-through', 'cable-glute-kickback', 'glute-bridge', 'hip-abduction-machine'],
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
    'lower-back': ['conventional-deadlift', 'sumo-deadlift', 'good-morning', 'barbell-row', 't-bar-row', 'romanian-deadlift', 'back-squat', 'front-squat', 'overhead-press', 'push-press', 'ab-wheel-rollout', 'barbell-hip-thrust', 'kettlebell-swing', 'superman'],
    knees: ['leg-extension', 'dumbbell-walking-lunge', 'bulgarian-split-squat', 'hack-squat', 'dumbbell-step-up', 'dumbbell-reverse-lunge', 'bodyweight-lunge', 'box-jump', 'burpee'],
    shoulders: ['overhead-press', 'machine-shoulder-press', 'seated-dumbbell-shoulder-press', 'arnold-press', 'push-press', 'behind-the-neck-press', 'dip', 'dip-machine', 'pec-deck', 'incline-bench-press', 'incline-dumbbell-fly', 'dumbbell-pullover', 'cable-crossover'],
    wrists: ['push-up', 'front-squat', 'dip', 'ab-wheel-rollout', 'burpee', 'dumbbell-floor-press'],
  };
  E.templateFor = (days) => (days <= 3 ? 'fullbody' : days === 4 ? 'upperlower' : days === 5 ? 'five' : 'ppl');
  // bodyweight moves that need a bar, dip station or wheel; the rest only need a floor
  E.NEEDS_STATION = ['pull-up', 'chin-up', 'dip', 'inverted-row', 'hanging-knee-raise', 'ab-wheel-rollout', 'hanging-leg-raise', 'decline-crunch', 'box-jump', 'nordic-hamstring-curl', 'copenhagen-plank'];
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
    c.sort((a, b) => score(b) - score(a)); return c[0] || null;
  };
  // Adapt a program day to today's time and equipment. Returns { exercises, swapped:[{from,to}], dropped:[name], trimmed:boolean }
  E.adaptDay = (dayExercises, profile, opts) => {
    const o = opts || {}; const eqProfile = o.equipment ? Object.assign({}, profile, { equipment: o.equipment }) : profile;
    const minutes = o.minutes || null; const used = new Set(); const out = []; const swapped = []; const dropped = [];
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
      const over = () => E.estimateMinutes(out, profile.settings, profile) > minutes;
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
  E.pickForSlot = (slot, profile, used) => {
    for (const id of SLOT[slot] || []) {
      const ex = E.ex(id); if (!ex) continue;
      if (used.has(id)) continue;
      if (!E.equipmentOk(ex, profile)) continue;
      if (E.excludedByInjury(id, profile)) continue;
      return ex;
    }
    return null;
  };
  E.estimateMinutes = (dayExercises, settings, profile) => {
    let min = 5; // general warm-up; cardio finishers are counted separately (E.dayCardioMinutes)
    for (const d of dayExercises) { const ex = E.ex(d.exId); if (!ex || ex.equipment === 'cardio') continue; const rest = E.restFor(ex, settings, profile) / 60; min += d.sets * (0.75 + rest) + (E.isCompound(ex) ? 2 : 0.5); }
    return Math.round(min);
  };
  E.dayCardioMinutes = (dayExercises) => dayExercises.reduce((a, d) => a + (d.minutes || 0), 0);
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
    return { split: key, daysPerWeek: days, days: out, createdAt: new Date().toISOString(), cycleIndex: 0, weekStart: E.weekStart(new Date()), cardio: { sessions: cardio.sessions, minutes: cardio.minutes, intensity: cardio.intensity }, notes: E.programNotes(profile) };
  };
  E.programNotes = (profile) => {
    const n = [];
    if ((profile.injuries || []).length) n.push('Because you flagged ' + profile.injuries.join(', ').replace('lower-back', 'lower back') + ', exercises that load that area heavily were left out. Work in a pain-free range and see a physiotherapist for a proper plan.');
    if (profile.experience === 'beginner') n.push('Beginner block: 2 sets per exercise for the first two weeks, then 3. Add load whenever every set reaches the top of the rep range.');
    if (profile.experience === 'adaptive') n.push('Adaptive pace: log reps left on your sets so the app can tell easy from hard. Steps get bigger when sets are easy, hold when they grind, and shrink after a miss. Deloads are suggested only when two or more lifts stall.');
    if (E.LEAN_GOALS.includes(profile.goal)) n.push('Lean-up: every session ends with core work and an optional 15-minute incline walk (lift first, then walk). Skip the walk on days you do a separate cardio session.');
    return n;
  };
  // Which program day comes next: rotate through days by the last completed program session.
  E.nextDayIndex = (program, sessions) => {
    if (!program || !program.days.length) return 0;
    const last = sessions.find((s) => s.status === 'done' && s.dayIndex != null && s.programId === program.createdAt);
    if (!last) return 0;
    return (last.dayIndex + 1) % program.days.length;
  };
  // Weekly muscle-set volume from a program (planned) — primary 1, secondary 0.5
  E.programWeeklySets = (program) => {
    const vol = {}; const days = program.days; const per = program.daysPerWeek / days.length;
    for (const d of days) for (const x of d.exercises) { const ex = E.ex(x.exId); if (!ex) continue; E.addVolume(vol, ex, x.sets * per); }
    return E.groupMuscles(vol);
  };
  const GROUP = { chest: 'chest', back: 'back', lats: 'back', 'upper-back': 'back', 'lower-back': 'core', shoulders: 'shoulders', 'front-delts': 'shoulders', 'side-delts': 'shoulders', 'rear-delts': 'shoulders', biceps: 'biceps', triceps: 'triceps', forearms: 'forearms', quads: 'quads', hamstrings: 'hamstrings', glutes: 'glutes', calves: 'calves', abs: 'core', obliques: 'core', 'hip-adductors': 'glutes', 'hip-abductors': 'glutes', 'full-body': null, cardio: null };
  E.MUSCLE_GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core'];
  // Fractional sets (Pelland 2025): each muscle group counted once per exercise — primary 1, secondary 0.5
  E.addVolume = (vol, ex, n) => {
    const prim = new Set(); const sec = new Set();
    for (const m of ex.primary || []) { const g = GROUP[m]; if (g) prim.add(g); }
    for (const m of ex.secondary || []) { const g = GROUP[m]; if (g && !prim.has(g)) sec.add(g); }
    prim.forEach((g) => { vol[g] = (vol[g] || 0) + n; });
    sec.forEach((g) => { vol[g] = (vol[g] || 0) + n * 0.5; });
  };
  E.groupMuscles = (vol) => E.MUSCLE_GROUPS.map((g) => ({ group: g, sets: +(vol[g] || 0).toFixed(1) }));
  E.weeklyVolume = (sessions, weekStart) => {
    const vol = {};
    for (const s of sessions) { if (s.status !== 'done' || !E.inWeek(s.date, weekStart)) continue; for (const x of s.exercises || []) { const ex = E.ex(x.exId); if (!ex || ex.equipment === 'cardio') continue; const n = (x.sets || []).filter((t) => t.done && t.type !== 'warm' && ((t.reps || 0) > 0 || (t.sec || 0) > 0)).length; if (n) E.addVolume(vol, ex, n); } }
    return E.groupMuscles(vol);
  };

  // ---------- dates ----------
  E.today = () => { const d = new Date(); return E.ymd(d); };
  E.ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  E.parse = (ymd) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(y, m - 1, d); };
  E.weekStart = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return E.ymd(x); }; // Monday
  E.addDays = (ymd, n) => { const d = E.parse(ymd); d.setDate(d.getDate() + n); return E.ymd(d); };
  E.inWeek = (ymd, weekStart) => ymd >= weekStart && ymd < E.addDays(weekStart, 7);
  E.weeksBetween = (a, b) => Math.floor((E.parse(b) - E.parse(a)) / (7 * 864e5));

  // ---------- session stats ----------
  E.sessionTotals = (session) => {
    let sets = 0, volume = 0, cardioMin = 0;
    for (const x of session.exercises || []) { for (const t of x.sets || []) { if (t.done && t.type !== 'warm') { sets++; volume += (t.w || 0) * (t.reps || 0); } } if (x.cardio && x.cardio.minutes) cardioMin += x.cardio.minutes; }
    const dur = session.startedAt && session.endedAt ? Math.round((new Date(session.endedAt) - new Date(session.startedAt)) / 60000) : null;
    return { sets, volume: Math.round(volume), cardioMin, durationMin: dur };
  };
  // PR check for a single set against history (excluding current session)
  E.isPR = (ex, set, hist) => {
    if (!set.done || !set.reps || set.type === 'warm') return null;
    const e1 = E.e1rm(set.w || 0, set.reps, 0);
    const best = E.bestE1rm(hist).best;
    if (E.loadType(ex) === 'bodyweight' && !set.w) { let bestReps = 0; for (const h of hist) for (const s of h.sets) if (!s.w) bestReps = Math.max(bestReps, s.reps || 0); return set.reps > bestReps && bestReps > 0 ? 'reps' : null; }
    if (best > 0 && e1 > best + 0.01) return 'e1rm';
    return null;
  };
  E.streaks = (sessions, program) => {
    const done = sessions.filter((s) => s.status === 'done' && s.kind !== 'activity');
    const planned = Math.max(1, (program && program.daysPerWeek) || 3);
    const weeks = {}; for (const s of done) { const w = E.weekStart(E.parse(s.date)); weeks[w] = (weeks[w] || 0) + 1; }
    let streak = 0; let w = E.weekStart(new Date());
    const thisWeek = weeks[w] || 0;
    if (thisWeek >= planned) { streak = 1; w = E.addDays(w, -7); } else w = E.addDays(w, -7);
    while ((weeks[w] || 0) >= planned) { streak++; w = E.addDays(w, -7); }
    return { weekStreak: streak, thisWeek, planned, total: done.length };
  };
  E.deloadDue = (program, sessions, profile) => {
    if (!program) return false;
    if (program.deloadUntil && program.deloadUntil >= E.today()) return true;
    if (program.skipDeloadWeek === E.weekStart(new Date())) return false;
    const weeks = E.weeksBetween(program.weekStart, E.today());
    const exp = (profile && profile.experience) || 'beginner';
    if (exp === 'adaptive') { // reactive: two or more lifts flagged as stalled in the last two weeks
      const since = E.addDays(E.today(), -E.DEFAULTS.adaptive.lookbackDays); const stalled = new Set();
      for (const s of sessions) { if (s.status !== 'done' || s.date < since) continue; for (const x of s.exercises || []) if (x.target && x.target.flags && x.target.flags.stall) stalled.add(x.exId); }
      return stalled.size >= E.DEFAULTS.adaptive.stallExercisesForDeload && program.lastDeloadWeek !== E.weekStart(new Date());
    }
    if (exp === 'beginner' && weeks < E.DEFAULTS.beginnerNoDeloadWeeks) return false;
    const done = sessions.filter((s) => s.status === 'done' && s.programId === program.createdAt);
    return done.length >= 8 && weeks > 0 && weeks % E.DEFAULTS.deloadEveryWeeks === 0 && program.lastDeloadWeek !== E.weekStart(new Date());
  };
})();
