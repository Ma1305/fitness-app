/* App shell: routing, sign-in, start-up. */
(function () {
  const App = (window.App = { actions: {}, screens: {}, tab: 'today', params: {} });
  const h = UI.h;
  App.profile = () => Store.profile || {};
  App.settings = () => (Store.profile && Store.profile.settings) || {};
  App.units = () => Engine.units(App.profile());
  App.fmtW = (kg, d) => Engine.fmtW(kg, App.units(), d);
  window.EXERCISES_CUSTOM_LOOKUP = (id) => ((Store.profile && Store.profile.custom) || []).find((x) => x.id === id) || null;
  App.allExercises = () => window.EXERCISES.concat((Store.profile && Store.profile.custom) || []);

  // ---------- search ----------
  // query and library are normalised the same way (hyphens, plurals, gym shorthand), then compared word by word.
  // Score: 10 = the exact name or an alias; otherwise the mean over the query words of the best place each word was found. 0 = no match.
  const SHORT = { db: 'dumbbell', dumbell: 'dumbbell', bb: 'barbell', kb: 'kettlebell', rdl: 'romanian deadlift', dl: 'deadlift', ohp: 'overhead press', bss: 'bulgarian split squat', calve: 'calf', flye: 'fly', flie: 'fly', butt: 'glute', bum: 'glute', single: 'one', legged: 'leg', handed: 'arm' };
  const PART_OF = { delt: 'shoulder', lat: 'back', chest: 'pec', quad: 'leg', hamstring: 'leg', calf: 'leg', bicep: 'arm', tricep: 'arm', forearm: 'arm', ab: 'core', oblique: 'core' };
  const SKIP = ['with', 'in', 'on', 'a', 'the', 'and', 'of', 'to'];
  const POINTS = [3, 2.5, 2, 2.2, 0.5]; // own name, equipment, alias, main muscle, other muscle or movement; 60% when the word is only started
  const stem = (w) => { const s = /(ch|sh|ss)es$/.test(w) ? w.slice(0, -2) : w.length > 2 && /[^su]s$/.test(w) ? w.slice(0, -1) : w; return SHORT[s] || s; };
  const words = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter((w) => w && !SKIP.includes(w)).flatMap((w) => stem(w).split(' '));
  const cache = new WeakMap();
  const fields = (e) => {
    if (!cache.has(e)) {
      const names = [e.name, ...(e.aliases || [])].map(words); const main = (e.primary || []).flatMap(words);
      const kit = ['machine', 'cable', 'cardio'].includes(e.equipment) ? [e.equipment, 'machine'] : [e.equipment];
      cache.set(e, { names: names.map((n) => n.join(' ')), own: names[0], levels: [names[0], kit, names.flat(), main.concat(main.map((m) => PART_OF[m]).filter(Boolean)), [...(e.secondary || []), e.movement].flatMap(words)] });
    }
    return cache.get(e);
  };
  const grade = (e, qw) => { // [score, number of query words found]
    const f = fields(e); const q = qw.join(' ');
    if (f.names.some((n) => n.replace(/ /g, '') === q.replace(/ /g, ''))) return [10, qw.length];
    const p = qw.map((w) => Math.max(...f.levels.map((l, k) => (l.includes(w) ? POINTS[k] : (k < 3 || w.length > 2) && l.some((x) => x.startsWith(w)) ? POINTS[k] * 0.6 : 0))));
    const mean = p.reduce((a, b) => a + b, 0) / qw.length; if (!mean) return [0, 0];
    const spare = f.own.filter((x) => !qw.some((w) => x.startsWith(w))).length; // name words the query did not mention
    const isMuscle = qw.every((w) => f.levels[3].includes(w)); // "chest", "rear delts": exercises for that muscle first
    return [Math.max(0.1, mean + (isMuscle ? 1 : 0) + (f.names.some((n) => (' ' + n).includes(' ' + q)) ? 0.05 : 0) - Math.min(spare, 4) * 0.05), p.filter(Boolean).length];
  };
  // letters changed, missing, added or swapped between two words, up to 2
  const typos = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 3; let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p1[j] + 1, r[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), p2 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? p2[j - 2] + 1 : 9); p2 = p1; p1 = r; } return p1[b.length]; };
  let dict = [], dictFor = 0;
  const spell = (qw, list) => {
    if (dictFor !== list.length) { dictFor = list.length; dict = [...new Set(list.flatMap((e) => fields(e).levels.flat()))]; }
    return qw.map((w) => { if (w.length < 4 || dict.some((x) => x.startsWith(w))) return w; let best = null, d = 9; for (const x of dict) { const same = x.slice(0, 2) === w.slice(0, 2) ? 0 : 0.6; const k = Math.min(typos(w, x), w.length > 4 ? typos(w, x.slice(0, w.length)) + 0.5 : 9) + same; if (k < d) { d = k; best = x; } } return d <= (w.length > 4 ? 2 : 1) ? best : w; });
  };
  let asked = null, meant = []; // the correction is worked out once per search, not once per exercise
  App.exScore = (e, q) => { if (q !== asked) { asked = q; meant = spell(words(q), window.EXERCISES); } const qw = meant; if (!qw.length) return 1; const [s, n] = grade(e, qw); return n === qw.length ? s : 0; };
  App.exSearch = (list, q) => {
    let qw = words(q); if (!qw.length) return list.slice(); qw = spell(qw, list);
    const rows = list.map((e) => [e, ...grade(e, qw)]).sort((a, b) => b[1] - a[1]);
    const hits = rows.filter(([, , n]) => n === qw.length).map(([e]) => e);
    if (hits.length > 2) return hits;
    // few or no full matches: add the closest names (at least half the words) so a near miss never shows an empty list
    return hits.concat(rows.filter(([, s, n]) => s && n < qw.length && n * 2 >= qw.length).map(([e]) => e).slice(0, 8));
  };

  // ---------- extension points (filled by activities.js and routines.js) ----------
  App.sessionHooks = { create: [], finish: [] }; // create: (session, opts); finish: (session)
  App.moreViews = []; // { id, title, desc, icon, render, mount? }
  App.runHooks = (list, ...args) => list.forEach((fn) => { try { fn(...args); } catch (e) { console.error('hook', e); } });

  // ---------- "When" picker: Now, or Earlier with date, start time and duration ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  App.whenFields = (id, opts) => {
    const o = opts || {}; const earlier = !!o.earlier; const ask = o.askDuration !== false;
    const start = new Date(Date.now() - (o.minutes || 60) * 60000);
    const date = Engine.ymd(start); const time = `${pad2(start.getHours())}:${pad2(Math.floor(start.getMinutes() / 5) * 5)}`;
    return `<div class="field" id="${id}" data-ask-duration="${ask ? 1 : 0}"><label>When</label>
      <div class="seg" data-when-mode>${[['now', 'Now'], ['earlier', 'Earlier']].map(([v, l]) => `<button type="button" class="${(v === 'earlier') === earlier ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="${ask ? 'g3' : 'g2'} ${earlier ? '' : 'hidden'}" data-when-earlier style="margin-top:8px">
        <div class="field" style="margin:0"><label>Date</label><input class="input" type="date" data-when="date" value="${date}" max="${Engine.today()}"></div>
        <div class="field" style="margin:0"><label>Start</label><input class="input" type="time" data-when="time" value="${time}"></div>
        ${ask ? `<div class="field" style="margin:0"><label>Minutes</label><input class="input num" type="number" min="1" inputmode="numeric" data-when="minutes" value="${o.minutes || ''}" placeholder="optional"></div>` : ''}
      </div>
      <div class="help ${earlier ? '' : 'hidden'}" data-when-help>From memory? Rough numbers are fine.</div></div>`;
  };
  App.bindWhen = (id, onChange) => {
    const root = UI.el(id); if (!root) return;
    const seg = UI.q('[data-when-mode]', root), min = UI.q('[data-when="minutes"]', root); if (min) min.addEventListener('focus', () => setTimeout(() => min.select(), 0)); // typing replaces the suggested length instead of adding digits to it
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
    const minutes = root.dataset.askDuration === '1' && +val('minutes') > 0 ? Math.min(600, Math.round(+val('minutes'))) : null; // ten hours at most: more is a slip of the finger and would move the start to another day
    const start = Math.min(d.getTime(), now.getTime() - (minutes || 0) * 60000); // it cannot end in the future
    const startDate = new Date(start);
    return { backdated: true, date: Engine.ymd(startDate), startedAt: startDate.toISOString(), endedAt: minutes ? new Date(start + minutes * 60000).toISOString() : null, minutes };
  };

  // ---------- theme ----------
  App.applyTheme = (t) => { const r = document.documentElement; if (t === 'light' || t === 'dark') r.dataset.theme = t; else delete r.dataset.theme; try { localStorage.setItem('theme', t || 'system'); } catch (e) { /* ignore */ } };
  // tab bar on for the main app, off for sign-in and first run
  App.chrome = (on) => { document.body.classList.toggle('bare', !on); if (!on) { document.body.classList.remove('on-workout'); UI.keepAwake(false); App.resumeBar(); } };

  // ---------- routing ----------
  // Screens: today, history, progress, library (the Exercises tab), more (behind the menu button on Today) and workout. A screen has render() -> html and optionally mount(root) and leave().
  const TABS = ['today', 'history', 'progress', 'library'];
  App.go = (tab, params) => {
    const old = App.screens[App.tab]; if (old && App.tab !== tab && old.leave) old.leave();
    App.tab = tab; App.params = params || {}; const shown = TABS.includes(tab) ? tab : 'today';
    UI.qa('.tab').forEach((b, i) => { const on = b.dataset.tab === shown; b.classList.toggle('active', on); if (on) { b.setAttribute('aria-current', 'page'); UI.el('tabbar').style.setProperty('--i', i); } else b.removeAttribute('aria-current'); });
    App.render(true); window.scrollTo(0, 0); UI.changed(); if (reload) maybeReload(); // changed: the second half of a double tap must not hit what has just come to that place
  };
  App.render = (anim) => {
    const sc = App.screens[App.tab]; if (!sc) return; const root = UI.el('root'); const rails = UI.qa('.rail[id]', root).map((el) => [el.id, el.scrollLeft]);
    root.innerHTML = `<section class="screen screen-${App.tab} ${anim ? 'anim' : ''}">${sc.render()}</section>`; rails.forEach(([id, x]) => { const el = UI.el(id); if (el) el.scrollLeft = x; });
    document.body.classList.toggle('on-workout', App.tab === 'workout'); if (App.tab !== 'workout') UI.keepAwake(false);
    if (sc.mount) sc.mount(root); App.resumeBar(); Fig.sync();
  };
  // data changed underneath: draw again without losing anything typed and not saved yet
  App.refresh = () => {
    if (!Store.ready || !Store.profile || document.body.classList.contains('bare')) return;
    const moved = App.live.sync(); if (App.tab === 'workout') { if (moved) { if (App.live.session) App.render(); else App.go('history'); } } else { const back = UI.keepTyped(UI.el('root')); App.render(); back(); }
    UI.repage();
  };

  // ---------- bar above the tabs while a workout is open ----------
  let barT = null;
  App.resumeBar = () => {
    const b = UI.el('resume'), s = Store.ready && !document.body.classList.contains('bare') ? App.live.session || Store.activeSession() : null; clearInterval(barT); const on = !!s && !['workout', 'today'].includes(App.tab); b.classList.toggle('hidden', !on); document.body.classList.toggle('has-resume', on); if (!on) return;
    const i = s.exercises.findIndex((x) => (x.cardio ? !x.cardio.done : x.sets.some((t) => !t.done))); const x = s.exercises[i < 0 ? s.exercises.length - 1 : i]; const ex = x && Engine.ex(x.exId);
    const line = () => { const t = UI.timer.state(); if (t.active) return `${h(t.label)} ${UI.clock(t.left)}`; const done = s.exercises.reduce((a, q) => a + (q.sets || []).filter((k) => k.done && k.type !== 'warm').length, 0); return `${s.backdated || App.isStale(s) ? UI.fmtDate(s.date) : UI.fmtDur(Math.max(0, Math.floor((Date.now() - Date.parse(s.startedAt)) / 6e4)))} · ${done} ${done === 1 ? 'set' : 'sets'} done`; };
    b.innerHTML = `${Fig.thumb(ex, 's44')}<span class="sp"><b class="clip">${h(Engine.sessionName(s))}</b><span class="cap" id="resume-line">${line()}</span></span><span class="go">Resume</span>`;
    barT = setInterval(() => { const el = UI.el('resume-line'); if (el) el.innerHTML = line(); }, 1000);
  };
  App.actions['resume-workout'] = () => { UI.timer.unlock(); App.live.sync(); App.go('workout'); };

  // ---------- screens: loading / auth / verify ----------
  App.showLoading = (msg) => { App.chrome(false); UI.el('root').innerHTML = `<div class="auth wait"><img class="logo" src="icons/icon-192.png" alt="Loading">${msg ? `<p class="center">${h(msg)}</p>` : ''}</div>`; };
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
      <p>${signup ? 'One account, yours only. Use the owner email.' : 'Private workout log. Sign in to continue.'}</p>
      <form id="auth-form" class="stack" autocomplete="on">
        <div class="field"><label for="auth-email">Email</label><input class="input" id="auth-email" type="email" autocomplete="username" inputmode="email" required value="${h(window.OWNER_EMAIL)}"></div>
        <div class="field"><label for="auth-pw">Password</label><input class="input" id="auth-pw" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required></div>
        <div id="auth-err" class="auth-err hidden"></div>
        <button class="btn" type="submit">${signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <div class="row between">
        <button class="link" data-action="auth-mode" data-mode="${signup ? 'signin' : 'signup'}">${signup ? 'I already have an account' : 'First time? Create account'}</button>
        ${signup ? '' : '<button class="link" data-action="auth-reset">Forgot password</button>'}
      </div>
      <p class="cap">Data is stored in your own Firebase project and only the verified owner email can read or write it.</p>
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
      <p>A verification link went to <b>${h(user.email)}</b>. Open it (check spam too), then come back and tap the button.</p>
      <div class="stack">
        <button class="btn" data-action="verify-check">I've verified</button>
        <button class="btn q" data-action="verify-resend">Resend link</button>
        <button class="btn q" data-action="sign-out">Sign out</button>
      </div></div>`;
  };
  App.actions['verify-check'] = async () => { try { const u = await Store.reloadUser(); if (u.emailVerified) { await u.getIdToken(true); App.onUser(u); } else UI.toast('Not verified yet. Open the link in the email first.'); } catch (e) { UI.toast(authError(e)); } };
  App.actions['verify-resend'] = async () => { try { await Store.sendVerification(); UI.toast('Verification email sent'); } catch (e) { UI.toast(authError(e)); } };
  App.actions['sign-out'] = async () => { if (await UI.confirm('Sign out?', 'Your data stays in the cloud. You will need your password to sign back in.', 'Sign out')) { App.live.flush(); UI.timer.stop(); App.live.session = null; Store.signOut(); } };

  // ---------- start-up ----------
  App.onUser = (user) => {
    if (!user) { Store.stop(); UI.closeAll(); App.showAuth('signin'); return; }
    if (!user.emailVerified) { App.showVerify(user); return; }
    if (Store.user && Store.user.uid === user.uid && Store.ready) return;
    App.showLoading(); Store.start(user);
  };
  // A new version takes over in the background. The page picks it up when nothing is in progress, or the next time the app is put away.
  let reload = false;
  const maybeReload = () => { if (!UI.sheetOpen() && !document.activeElement.matches('input, textarea') && (document.hidden || (App.tab !== 'workout' && !UI.pageOpen()))) { reload = false; App.live.flush(); location.reload(); } }; // an open sheet may hold typing that is not saved yet
  const startWorker = () => {
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return; const sw = navigator.serviceWorker;
    if (Store.emulated) { sw.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())); return; } // no offline cache while developing
    const had = !!sw.controller; sw.addEventListener('controllerchange', () => { if (had) { reload = true; maybeReload(); } });
    let checked = Date.now(); sw.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (document.hidden) { if (reload) maybeReload(); } else if (Date.now() - checked > 36e5) { checked = Date.now(); r.update().catch(() => {}); } })).catch((e) => console.warn('sw', e));
  };
  document.addEventListener('DOMContentLoaded', () => {
    try { App.applyTheme(localStorage.getItem('theme') || 'system'); } catch (e) { /* ignore */ }
    startWorker();
    UI.qa('.tab').forEach((b) => b.addEventListener('click', () => { UI.timer.unlock(); UI.haptic(); if (App.tab === b.dataset.tab) window.scrollTo({ top: 0, behavior: 'smooth' }); if (App.tab !== b.dataset.tab || Object.keys(App.params).length) App.go(b.dataset.tab); }));
    Store.on('ready', () => {
      if (!Store.profile || !Store.profile.program) { App.showOnboarding(null); return; }
      if (App.settings().theme) App.applyTheme(App.settings().theme);
      App.live.recover(); if (!Store.listed) { let once = true; Store.on('sessions', () => { if (once) { once = false; App.live.recover(); } }); } App.chrome(true); UI.timer.restore(); const open = Store.activeSession(); if (open) App.live.load(open);
      App.go(open && !App.isStale(open) ? 'workout' : 'today'); setTimeout(Fig.preload, 1200);
    });
    ['profile', 'sessions', 'body', 'net'].forEach((n) => Store.on(n, App.refresh));
    Store.on('error', (e) => UI.toast(e && e.code === 'permission-denied' ? 'The database refused that. Sign out and in again.' : e && e.what === 'entry' ? 'Not saved. Close the app, open it again and enter it once more.' : App.live.kept ? 'Not saved. Close the app and open it again; your sets are kept on this phone.' : 'Not saved: this phone is out of space. Keep the app open and free some.'));
    Store.on('unreachable', () => { if (!Store.ready) App.showLoading('No connection. Your data loads as soon as you are back online.'); });
    // the app can stay open for days: a new day changes what is due, also on the screen under an open page or sheet
    let day = Engine.today(); document.addEventListener('visibilitychange', () => { if (document.hidden || day === Engine.today()) return; day = Engine.today(); App.screens.today.reset(); App.refresh(); });
    Store.onAuth(App.onUser);
  });
})();
