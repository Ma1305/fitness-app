/* App shell: boot, auth, onboarding, routing. */
(function () {
  const App = (window.App = { actions: {}, screens: {}, tab: 'today', params: {}, state: {} });
  const h = UI.h;
  App.profile = () => Store.profile || {};
  App.settings = () => (Store.profile && Store.profile.settings) || {};
  App.units = () => Engine.units(App.profile());
  App.fmtW = (kg, d) => Engine.fmtW(kg, App.units(), d);
  window.EXERCISES_CUSTOM_LOOKUP = (id) => ((Store.profile && Store.profile.custom) || []).find((x) => x.id === id) || null;
  App.allExercises = () => window.EXERCISES.concat((Store.profile && Store.profile.custom) || []);
  // search score: 0 = no match; higher = better (exact name/alias > name/alias phrase match > all words in name/aliases > words anywhere)
  App.exScore = (e, q) => {
    const ql = (q || '').trim().toLowerCase(); if (!ql) return 1;
    const name = e.name.toLowerCase(); const aliases = (e.aliases || []).map((a) => a.toLowerCase());
    if (name === ql || aliases.includes(ql)) return 5;
    if (name.includes(ql) || aliases.some((a) => a.includes(ql))) return 4;
    const words = ql.split(/\s+/); const nameHay = [name, ...aliases].join(' ');
    if (words.every((w) => nameHay.includes(w))) return 3;
    const hay = [nameHay, ...(e.primary || []), ...(e.secondary || []), e.equipment, e.movement].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w)) ? 1 : 0;
  };
  App.exMatch = (e, q) => App.exScore(e, q) > 0;
  App.exSearch = (list, q) => list.map((e) => [e, App.exScore(e, q)]).filter(([, sc]) => sc > 0).sort((a, b) => b[1] - a[1]).map(([e]) => e);

  // ---------- extension points (filled by data/activities.js, activities.js, routines.js) ----------
  App.todayActions = []; // { label, action }: extra buttons on the Today hero
  App.workoutBlocks = []; // (session) => html, rendered above the exercise cards
  App.sessionHooks = { create: [], finish: [] }; // create: (session, opts); finish: (session)
  App.moreViews = []; // { id, title, desc, render, mount? }
  App.runHooks = (list, ...args) => list.forEach((fn) => { try { fn(...args); } catch (e) { console.error('hook', e); } });

  // ---------- "When" picker: Now, or Earlier with date, start time and duration ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  App.whenFields = (id, opts) => {
    const o = opts || {}; const earlier = !!o.earlier; const ask = o.askDuration !== false;
    const start = new Date(Date.now() - (o.minutes || 60) * 60000);
    const date = Engine.ymd(start); const time = `${pad2(start.getHours())}:${pad2(Math.floor(start.getMinutes() / 5) * 5)}`;
    return `<div class="field" id="${id}" data-ask-duration="${ask ? 1 : 0}"><label>When</label>
      <div class="seg" data-when-mode>${[['now', 'Now'], ['earlier', 'Earlier']].map(([v, l]) => `<button type="button" class="${(v === 'earlier') === earlier ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="${ask ? 'grid3' : 'grid2'} ${earlier ? '' : 'hidden'}" data-when-earlier style="margin-top:8px">
        <div class="field" style="margin:0"><label>Date</label><input class="input" type="date" data-when="date" value="${date}" max="${Engine.today()}"></div>
        <div class="field" style="margin:0"><label>Start</label><input class="input" type="time" data-when="time" value="${time}"></div>
        ${ask ? `<div class="field" style="margin:0"><label>Minutes</label><input class="input num" type="number" min="1" inputmode="numeric" data-when="minutes" value="${o.minutes || ''}" placeholder="optional"></div>` : ''}
      </div>
      <div class="help ${earlier ? '' : 'hidden'}" data-when-help>Logged later: details from memory count as approximate, so rough is fine.</div></div>`;
  };
  App.bindWhen = (id, onChange) => {
    const root = UI.el(id); if (!root) return;
    const seg = UI.q('[data-when-mode]', root);
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      UI.qa('button', seg).forEach((x) => x.classList.toggle('on', x === b));
      const earlier = b.dataset.v === 'earlier';
      UI.q('[data-when-earlier]', root).classList.toggle('hidden', !earlier); UI.q('[data-when-help]', root).classList.toggle('hidden', !earlier);
      if (onChange) onChange(earlier);
    });
  };
  App.readWhen = (id) => {
    const root = UI.el(id); const now = new Date();
    const on = root && UI.q('[data-when-mode] button.on', root);
    if (!root || !on || on.dataset.v !== 'earlier') return { backdated: false, date: Engine.today(), startedAt: now.toISOString(), endedAt: null, minutes: null };
    const val = (k) => { const el = UI.q(`[data-when="${k}"]`, root); return el ? el.value.trim() : ''; };
    const date = /^\d{4}-\d{2}-\d{2}$/.test(val('date')) ? val('date') : Engine.today();
    const [hh, mm] = (val('time') || '12:00').split(':').map(Number);
    const d = Engine.parse(date); d.setHours(hh || 0, mm || 0, 0, 0);
    const minutes = root.dataset.askDuration === '1' && +val('minutes') > 0 ? Math.round(+val('minutes')) : null;
    let start = d.getTime(); if (start > now.getTime()) start = now.getTime() - (minutes || 0) * 60000;
    const startDate = new Date(start);
    return { backdated: true, date: Engine.ymd(startDate), startedAt: startDate.toISOString(), endedAt: minutes ? new Date(start + minutes * 60000).toISOString() : null, minutes };
  };

  // ---------- theme ----------
  const THEME_COLOR = { light: '#F1F2EF', dark: '#000000' };
  App.applyTheme = (t) => {
    const r = document.documentElement; const forced = t === 'light' || t === 'dark';
    if (forced) r.dataset.theme = t; else delete r.dataset.theme;
    try { localStorage.setItem('theme', t || 'system'); } catch (e) { /* ignore */ }
    UI.qa('meta[name=theme-color]').forEach((m) => { m.content = THEME_COLOR[forced ? t : /dark/.test(m.media) ? 'dark' : 'light']; });
  };
  // tab bar on for the main app, off for sign-in and onboarding
  App.chrome = (on) => { UI.el('tabbar').classList.toggle('hidden', !on); if (!on) { UI.el('nav-title').textContent = ''; UI.el('nav-left').innerHTML = ''; document.body.classList.remove('on-workout'); UI.keepAwake(false); } };

  // ---------- routing ----------
  App.go = (tab, params) => {
    App.tab = tab; App.params = params || {}; App._animate = true;
    const shown = tab === 'workout' ? 'today' : tab;
    UI.qa('.tab').forEach((b, i) => { const on = b.dataset.tab === shown; b.classList.toggle('active', on); if (on) { b.setAttribute('aria-current', 'page'); UI.el('tabs').style.setProperty('--i', i); } else b.removeAttribute('aria-current'); });
    App.render(); window.scrollTo(0, 0);
  };
  App.render = () => {
    const sc = App.screens[App.tab]; if (!sc) return;
    Charts.destroyAll();
    const root = UI.el('root'); root.innerHTML = `<section class="screen active ${App._animate ? 'anim' : ''}" id="screen-${App.tab}">${sc.render()}</section>`; App._animate = false;
    if (sc.mount) sc.mount(root);
    UI.syncNav(); document.body.classList.toggle('on-workout', App.tab === 'workout');
    if (App.tab !== 'workout') UI.keepAwake(false);
  };
  App.refresh = () => { if (!Store.ready || !Store.profile) return; if (App.tab === 'workout') { if (App.screens.workout.onData) App.screens.workout.onData(); return; } App.render(); };
  document.addEventListener('DOMContentLoaded', () => {
    UI.qa('.tab').forEach((b) => b.addEventListener('click', () => { UI.timer.unlock(); UI.haptic(); App.go(b.dataset.tab); }));
  });

  // ---------- screens: loading / auth / verify ----------
  App.showLoading = (msg) => { App.chrome(false); UI.el('root').innerHTML = `<div class="auth"><img class="logo" src="icons/icon-192.png" alt=""><div class="eyebrow">${h(msg || 'Loading')}</div></div>`; };
  const authError = (e) => {
    const c = (e && e.code) || '';
    if (c === 'auth/configuration-not-found' || c === 'auth/operation-not-allowed') return 'Email/password sign-in is not enabled yet. In the Firebase console open Authentication → Sign-in method and enable Email/Password.';
    if (['auth/user-not-found', 'auth/wrong-password', 'auth/invalid-credential', 'auth/invalid-login-credentials'].includes(c)) return 'Wrong email or password.';
    if (c === 'auth/email-already-in-use') return 'That account already exists. Sign in instead.';
    if (c === 'auth/weak-password') return 'Use a password of at least 8 characters.';
    if (c === 'auth/network-request-failed') return 'No connection. Check your internet and try again.';
    if (c === 'auth/too-many-requests') return 'Too many attempts. Wait a minute and try again.';
    if (c === 'auth/invalid-email') return 'That email address does not look right.';
    return (e && e.message) || 'Something went wrong.';
  };
  App.showAuth = (mode) => {
    App.chrome(false);
    const signup = mode === 'signup';
    UI.el('root').innerHTML = `<div class="auth">
      <img class="logo" src="icons/icon-192.png" alt="">
      <h1>${signup ? 'Set up<br>your account' : 'Mani<br>Gym'}</h1>
      <p class="muted">${signup ? 'One account, yours only. Use the owner email.' : 'Private workout log. Sign in to continue.'}</p>
      <form id="auth-form" class="stack" autocomplete="on">
        <div class="field"><label for="auth-email">Email</label><input class="input" id="auth-email" type="email" autocomplete="username" inputmode="email" required value="${h(window.OWNER_EMAIL)}"></div>
        <div class="field"><label for="auth-pw">Password</label><input class="input" id="auth-pw" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required></div>
        <div id="auth-err" class="banner bad hidden"></div>
        <button class="btn primary big full" type="submit">${signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <div class="row between" style="margin-top:14px">
        <button class="btn ghost sm" data-action="auth-mode" data-mode="${signup ? 'signin' : 'signup'}">${signup ? 'I already have an account' : 'First time? Create account'}</button>
        ${signup ? '' : '<button class="btn ghost sm" data-action="auth-reset">Forgot password</button>'}
      </div>
      <p class="tiny faint" style="margin-top:24px">Data is stored in your own Firebase project and only the verified owner email can read or write it.</p>
    </div>`;
    UI.el('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = UI.el('auth-email').value.trim(), pw = UI.el('auth-pw').value; const err = UI.el('auth-err');
      err.classList.add('hidden');
      if (email.toLowerCase() !== window.OWNER_EMAIL.toLowerCase()) { err.textContent = 'This app is private to its owner. Use the owner email.'; err.classList.remove('hidden'); return; }
      const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
      try { if (signup) await Store.signUp(email, pw); else await Store.signIn(email, pw); }
      catch (ex) { err.textContent = authError(ex); err.classList.remove('hidden'); }
      btn.disabled = false;
    });
  };
  App.actions['auth-mode'] = (b) => App.showAuth(b.dataset.mode);
  App.actions['auth-reset'] = async () => {
    const email = (UI.el('auth-email') || {}).value || window.OWNER_EMAIL;
    try { await Store.resetPassword(email); UI.toast('Password reset email sent'); } catch (e) { UI.toast(authError(e)); }
  };
  App.showVerify = (user) => {
    App.chrome(false);
    UI.el('root').innerHTML = `<div class="auth">
      <img class="logo" src="icons/icon-192.png" alt="">
      <h1>Check<br>your email</h1>
      <p class="muted">A verification link went to <b>${h(user.email)}</b>. Open it (check spam too), then come back and tap the button.</p>
      <div class="stack">
        <button class="btn primary big full" data-action="verify-check">I've verified</button>
        <button class="btn ghost full" data-action="verify-resend">Resend link</button>
        <button class="btn ghost full" data-action="sign-out">Sign out</button>
      </div></div>`;
  };
  App.actions['verify-check'] = async () => { try { const u = await Store.reloadUser(); if (u.emailVerified) { await u.getIdToken(true); App.onUser(u); } else UI.toast('Not verified yet. Open the link in the email first.'); } catch (e) { UI.toast(authError(e)); } };
  App.actions['verify-resend'] = async () => { try { await Store.sendVerification(); UI.toast('Verification email sent'); } catch (e) { UI.toast(authError(e)); } };
  App.actions['sign-out'] = async () => { if (await UI.confirm('Sign out?', 'Your data stays in the cloud. You will need your password to sign back in.', 'Sign out')) Store.signOut(); };

  // ---------- onboarding ----------
  const OB = { step: 0, data: { name: '', units: Engine.DEFAULTS.units, goal: 'hypertrophy', experience: 'adaptive', daysPerWeek: 3, sessionMinutes: 60, equipment: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'cardio'], injuries: [], bodyweight: '', age: '', height: '', restingHr: '' } };
  const GOALS = [['hypertrophy', 'Build muscle', 'Moderate loads, 6–12 reps, more sets over time'], ['recomp', 'Build muscle, lean up', 'Muscle rep ranges, core in every session, 3 cardio sessions (a short incline walk after lifting counts)'], ['strength', 'Get stronger', 'Heavier loads on the big lifts, 3–6 reps'], ['general', 'General fitness', 'Balanced lifting plus regular cardio'], ['fatloss', 'Lose fat, keep muscle', 'Lifting to keep muscle, more weekly cardio']];
  App.GOAL_LABEL = Object.fromEntries(GOALS.map(([k, t]) => [k, t]));
  const EXP = [['adaptive', 'Adaptive (recommended)', 'Sets the pace per exercise from your logged reps and reps left: bigger jumps when sets are easy, holds when they grind, smaller steps after a miss'], ['beginner', 'New or restarting', 'Less than ~6 months of consistent lifting; adds load every session you hit the range'], ['intermediate', 'Intermediate', '6 months to 2 years; two-for-two rule, deload every 6 weeks'], ['advanced', 'Advanced', '2+ years, progress comes slowly']];
  App.EXP_LABEL = Object.fromEntries(EXP.map(([k, t]) => [k, t]));
  const EQUIP = [['barbell', 'Barbell + rack'], ['dumbbell', 'Dumbbells'], ['machine', 'Machines'], ['cable', 'Cable station'], ['bodyweight', 'Pull-up bar / dip station'], ['cardio', 'Treadmill / cardio machines']];
  const INJ = [['lower-back', 'Lower back'], ['knees', 'Knees'], ['shoulders', 'Shoulders'], ['wrists', 'Wrists']];
  App.showOnboarding = (existing) => {
    App.chrome(false);
    if (existing) Object.assign(OB.data, { name: existing.name || '', units: Engine.units(existing), goal: existing.goal, experience: existing.experience, daysPerWeek: existing.daysPerWeek, sessionMinutes: existing.sessionMinutes, equipment: existing.equipment || OB.data.equipment, injuries: existing.injuries || [], age: existing.age || '', height: existing.heightCm || '', restingHr: existing.restingHr || '' });
    OB.editing = !!existing; OB.step = 0; App.renderOnboarding();
  };
  App.renderOnboarding = () => {
    const d = OB.data; const steps = 5; const s = OB.step;
    const bar = `<div class="steps">${Array.from({ length: steps }, (_, i) => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>`;
    let body = '';
    if (s === 0) body = `<h1 class="display">About you</h1><p class="muted">Used to size the program and the cardio zones. Only the name is required.</p>
      <div class="field"><label>Name</label><input class="input" id="ob-name" value="${h(d.name)}" placeholder="Mani"></div>
      <div class="grid2"><div class="field"><label>Body weight (${d.units}, optional)</label><input class="input num" id="ob-bw" inputmode="decimal" value="${h(d.bodyweight)}"></div><div class="field"><label>Age (optional)</label><input class="input num" id="ob-age" inputmode="numeric" value="${h(d.age)}"></div></div>
      <div class="grid2"><div class="field"><label>Height cm (optional)</label><input class="input num" id="ob-height" inputmode="numeric" value="${h(d.height)}"></div><div class="field"><label>Resting HR (optional)</label><input class="input num" id="ob-rhr" inputmode="numeric" value="${h(d.restingHr)}"></div></div>`;
    if (s === 1) body = `<h1 class="display">Main goal</h1><p class="muted">Sets the rep ranges and how much cardio is suggested.</p><div class="option-list">${GOALS.map(([k, t, dd]) => `<button type="button" class="option ${d.goal === k ? 'on' : ''}" data-opt="goal" data-v="${k}"><div class="t">${t}</div><div class="d">${dd}</div></button>`).join('')}</div>`;
    if (s === 2) body = `<h1 class="display">Progression</h1><p class="muted">Adaptive learns the pace from your sets. The fixed levels use standard rules.</p><div class="option-list">${EXP.map(([k, t, dd]) => `<button type="button" class="option ${d.experience === k ? 'on' : ''}" data-opt="experience" data-v="${k}"><div class="t">${t}</div><div class="d">${dd}</div></button>`).join('')}</div>`;
    if (s === 3) body = `<h1 class="display">Schedule</h1><p class="muted">Days you can realistically lift each week, and how long a session can run.</p>
      <div class="field"><label>Days per week</label><div class="seg" data-seg="daysPerWeek">${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="${+d.daysPerWeek === n ? 'on' : ''}" data-v="${n}">${n}</button>`).join('')}</div><div class="help">${Engine.templateFor(+d.daysPerWeek) === 'fullbody' ? 'Full-body sessions, alternating A/B.' : Engine.templateFor(+d.daysPerWeek) === 'upperlower' ? 'Upper / lower split.' : Engine.templateFor(+d.daysPerWeek) === 'five' ? 'Upper, lower, push, pull, legs.' : 'Push / pull / legs, twice a week.'}</div></div>
      <div class="field"><label>Minutes per session</label><div class="seg" data-seg="sessionMinutes" style="font-size:.85rem">${[30, 45, 60, 75, 90, 105, 120].map((n) => `<button type="button" class="${+d.sessionMinutes === n ? 'on' : ''}" data-v="${n}" style="padding:9px 2px">${n}</button>`).join('')}</div><div class="help">Longer sessions get extra exercises for more coverage, up to about 10 hard sets per muscle per session.</div></div>`;
    if (s === 4) body = `<h1 class="display">Your gym</h1><p class="muted">Untick what you do not have. Flag areas to protect and heavy loading there is avoided.</p>
      <div class="field"><label>Equipment available</label><div class="chips">${EQUIP.map(([k, t]) => `<button type="button" class="chip ${d.equipment.includes(k) ? 'on' : ''}" data-multi="equipment" data-v="${k}">${t}</button>`).join('')}</div></div>
      <div class="field"><label>Areas to protect (optional)</label><div class="chips">${INJ.map(([k, t]) => `<button type="button" class="chip ${d.injuries.includes(k) ? 'on' : ''}" data-multi="injuries" data-v="${k}">${t}</button>`).join('')}</div><div class="help">This is not medical advice. If something hurts, stop and see a professional.</div></div>`;
    UI.el('root').innerHTML = `<div class="auth ob">${bar}${body}<div class="row between" style="margin-top:20px">${s > 0 ? '<button class="btn ghost" data-action="ob-back">Back</button>' : (OB.editing ? '<button class="btn ghost" data-action="ob-cancel">Cancel</button>' : '<span></span>')}<button class="btn primary" data-action="ob-next">${s === steps - 1 ? (OB.editing ? 'Save & rebuild program' : 'Build my program') : 'Continue'}</button></div></div>`;
    UI.qa('[data-seg]').forEach((seg) => seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; OB.collect(); d[seg.dataset.seg] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; App.renderOnboarding(); }));
    UI.qa('[data-opt]').forEach((o) => o.addEventListener('click', () => { d[o.dataset.opt] = o.dataset.v; App.renderOnboarding(); }));
    UI.qa('[data-multi]').forEach((c) => c.addEventListener('click', () => { const k = c.dataset.multi, v = c.dataset.v; const i = d[k].indexOf(v); if (i >= 0) d[k].splice(i, 1); else d[k].push(v); App.renderOnboarding(); }));
  };
  OB.collect = () => { const d = OB.data; const g = (id) => (UI.el(id) ? UI.el(id).value.trim() : null); if (g('ob-name') != null) { d.name = g('ob-name'); d.bodyweight = g('ob-bw'); d.age = g('ob-age'); d.height = g('ob-height'); d.restingHr = g('ob-rhr'); } };
  App.actions['ob-back'] = () => { OB.collect(); OB.step--; App.renderOnboarding(); };
  App.actions['ob-cancel'] = () => { App.chrome(true); App.go('more'); };
  App.actions['ob-next'] = () => {
    OB.collect(); const d = OB.data;
    if (OB.step === 0 && !d.name) { UI.toast('Add your name'); return; }
    if (OB.step === 4 && !d.equipment.length) { UI.toast('Pick at least one type of equipment'); return; }
    if (OB.step < 4) { OB.step++; App.renderOnboarding(); return; }
    const existing = Store.profile || {};
    const profile = {
      name: d.name, units: d.units, goal: d.goal, experience: d.experience, daysPerWeek: +d.daysPerWeek, sessionMinutes: +d.sessionMinutes, equipment: d.equipment.slice(), injuries: d.injuries.slice(),
      age: d.age ? +d.age : null, heightCm: d.height ? +d.height : null, restingHr: d.restingHr ? +d.restingHr : null,
      settings: Object.assign({ restTimer: false, warmups: false, theme: 'system' }, existing.settings || {}),
      exPrefs: existing.exPrefs || {}, custom: existing.custom || [], createdAt: existing.createdAt || new Date().toISOString(),
    };
    profile.program = Engine.generateProgram(profile);
    if (d.bodyweight) { const kg = Engine.fromUser(+d.bodyweight, d.units); profile.bodyweightKg = kg; const id = Store.newId(); Store.saveBody({ id, date: Engine.today(), weightKg: kg, createdAt: new Date().toISOString() }); }
    Store.profile = profile; // optimistic, so the first render already has the program
    Store.setProfile(profile);
    App.chrome(true);
    App.go('today');
    UI.toast(OB.editing ? 'Profile saved, program rebuilt' : 'Program ready');
  };

  // ---------- boot ----------
  App.onUser = (user) => {
    if (!user) { Store.stop(); App.showAuth('signin'); return; }
    if (!user.emailVerified) { App.showVerify(user); return; }
    if (Store.user && Store.user.uid === user.uid && Store.ready) return;
    App.showLoading('Syncing');
    Store.start(user);
  };
  document.addEventListener('DOMContentLoaded', () => {
    try { App.applyTheme(localStorage.getItem('theme') || 'system'); } catch (e) { /* ignore */ }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      if (Store.emulated) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())); // no offline cache while developing
      else navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
    }
    Store.on('ready', () => {
      if (!Store.profile || !Store.profile.program) { App.showOnboarding(null); return; }
      if (Store.profile.settings && Store.profile.settings.theme) App.applyTheme(Store.profile.settings.theme);
      App.chrome(true);
      App.go(Store.activeSession() ? 'workout' : 'today');
    });
    Store.on('profile', () => { if (Store.ready) App.refresh(); });
    Store.on('sessions', () => { if (Store.ready) App.refresh(); });
    Store.on('body', () => { if (Store.ready) App.refresh(); });
    Store.on('error', (e) => { if (e && e.code === 'permission-denied') UI.toast('Permission denied: verify your email and check the Firestore rules.'); });
    Store.onAuth(App.onUser);
  });
})();
