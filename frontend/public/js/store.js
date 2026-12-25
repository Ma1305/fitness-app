/* Firebase Auth + Firestore (offline-first). Data lives under users/{uid}; weights are stored in kg. */
(function () {
  // Firebase Auth re-checks the saved user online before it reports anyone as signed in: a stalled request would hold the app for 30 s and a server error
  // would sign the user out. Until the app is ready both count as "no network", which keeps the saved user.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    if ((window.Store && Store.ready) || !/securetoken\.googleapis\.com|identitytoolkit\.googleapis\.com\/v1\/accounts:lookup/.test(url)) return nativeFetch(input, init);
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 3000);
    try { const r = await nativeFetch(input, Object.assign({}, init, { signal: ac.signal })); if (r.status >= 500 || r.status === 429) throw new TypeError('auth server ' + r.status); return r; } finally { clearTimeout(t); }
  };

  const S = (window.Store = {
    user: null, profile: null, sessions: [], body: [], ready: false, fresh: false, // fresh: the server has confirmed the profile since the app started
    _subs: [], _handlers: {}, online: navigator.onLine,
  });
  firebase.initializeApp(window.FIREBASE_CONFIG);
  const auth = firebase.auth();
  const db = firebase.firestore();
  // Local development against the Firebase emulators: open the app with ?emu=1 (or set localStorage.emu = '1').
  let useEmu = false; try { useEmu = /[?&]emu=1/.test(location.search) || localStorage.getItem('emu') === '1'; if (/[?&]emu=0/.test(location.search)) { localStorage.removeItem('emu'); useEmu = false; } if (/[?&]emu=1/.test(location.search)) localStorage.setItem('emu', '1'); } catch (e) { /* ignore */ }
  if (useEmu) { auth.useEmulator('http://' + location.hostname + ':9099', { disableWarnings: true }); db.useEmulator(location.hostname, 8080); S.emulated = true; console.info('Using Firebase emulators'); }
  try { db.enablePersistence({ synchronizeTabs: true }).catch((e) => console.warn('persistence:', e.code)); } catch (e) { /* ignore */ }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ } // ask the browser not to evict the offline copy
  S.auth = auth; S.db = db;

  S.on = (ev, fn) => { (S._handlers[ev] = S._handlers[ev] || []).push(fn); };
  S.emit = (ev, data) => (S._handlers[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });
  window.addEventListener('online', () => { S.online = true; S.emit('net'); });
  window.addEventListener('offline', () => { S.online = false; S.emit('net'); });

  // ---- auth ----
  S.onAuth = (cb) => auth.onAuthStateChanged(cb);
  S.signIn = (email, pw) => auth.signInWithEmailAndPassword(email.trim(), pw);
  S.signUp = async (email, pw) => {
    const cred = await auth.createUserWithEmailAndPassword(email.trim(), pw);
    try { await cred.user.sendEmailVerification(); } catch (e) { console.warn(e); }
    return cred;
  };
  S.sendVerification = () => auth.currentUser.sendEmailVerification();
  S.reloadUser = async () => { await auth.currentUser.reload(); return auth.currentUser; };
  S.resetPassword = (email) => auth.sendPasswordResetEmail(email.trim());
  S.signOut = () => auth.signOut();

  // ---- data subscriptions ----
  const newestFirst = S.newestFirst = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.startedAt || '') < (b.startedAt || '') ? 1 : -1);
  S.userRef = () => db.collection('users').doc(S.user.uid);
  S.newId = () => db.collection('_').doc().id;

  S.start = (user) => {
    S.stop(); S.user = user; S.ready = false; S.listed = false; // listed: the workouts have really been read
    let gotProfile = false, gotSessions = false, gotBody = false;
    const check = () => { if (gotProfile && gotSessions && gotBody && !S.ready) { S.ready = true; S.emit('ready'); } };
    let last = null, mine = false, list0 = false; const sure = () => { const now = mine && list0; if (S.fresh !== now) { S.fresh = now; if (now) setTimeout(() => S.emit('fresh'), 0); } }; // both the profile and the list of workouts come from the server; false again while the line is gone
    // with metadata changes, so the server's own "no such document" is still reported after the cached guess
    S._subs.push(S.userRef().onSnapshot({ includeMetadataChanges: true }, (snap) => {
      mine = !snap.metadata.fromCache; sure();
      if (!snap.exists && snap.metadata.fromCache) { S.emit('unreachable'); return; } // empty cache and no answer yet: unknown, not a new user
      const data = snap.exists ? snap.data() : null; const json = JSON.stringify(data);
      if (gotProfile && json === last) return; last = json;
      if (!gotProfile) setTimeout(() => { if (S.user === user && !S.ready) { gotSessions = gotBody = true; check(); } }, 4000);
      S.profile = data; gotProfile = true; check(); S.emit('profile', S.profile);
    }, (err) => { console.error('profile', err); S.emit('error', err); }));
    // An empty list straight from the phone usually means the server has not answered yet, so wait for it, but at most 4 s once the profile is known: offline there is nothing more to come.
    const list = (query, name, take, got) => {
      let have = false; const done = () => { if (have) return; have = true; got(); check(); };
      S._subs.push(query.onSnapshot({ includeMetadataChanges: true }, (snap) => {
        if (name === 'sessions') { list0 = !snap.metadata.fromCache; sure(); }
        if (have && !snap.docChanges().length) return;
        if (!have && snap.empty && snap.metadata.fromCache) return;
        take(snap.docs.map((d) => d.data())); done(); S.emit(name, S[name]);
      }, (err) => { console.error(name, err); S.emit('error', err); }));
    };
    list(S.userRef().collection('sessions').orderBy('date', 'desc').limit(1000), 'sessions', (d) => { // one snapshot arrives for every write, the older ones too: a copy saved here later than that stays
      const mine = new Map(S.sessions.map((s) => [s.id, s])); S.sessions = d.map((s) => { const m = mine.get(s.id); return m && (m.savedAt || 0) > (s.savedAt || 0) ? m : s; }).sort(newestFirst); S.listed = true;
    }, () => { gotSessions = true; });
    list(S.userRef().collection('body').orderBy('date', 'desc').limit(1000), 'body', (d) => { S.body = d.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.createdAt || '') < (b.createdAt || '') ? 1 : -1)); }, () => { gotBody = true; });
  };
  S.stop = () => { S._subs.forEach((u) => u()); S._subs = []; S.user = null; S.profile = null; S.sessions = []; S.body = []; S.ready = S.fresh = false; };

  // ---- writes (never awaited by UI: offline writes resolve only once synced) ----
  // a write rejects when the phone's database refuses it and throws once Firestore has given up; both must reach the user
  // Resolves true once the server has it, false when it was refused. what: 'workout' has a second copy on the phone (session.js), the rest does not.
  const write = (fn, what) => { const no = (e) => { S.emit('error', Object.assign({}, { code: e && e.code, message: e && e.message, what })); return false; }; try { return fn().then(() => true, no); } catch (e) { return Promise.resolve(no(e)); } };
  S.saveProfile = (patch) => write(() => S.userRef().set(patch, { merge: true }));
  S.setProfile = (doc) => write(() => S.userRef().set(doc));
  S.saveSession = (session) => write(() => S.userRef().collection('sessions').doc(session.id).set(session), session.kind === 'activity' ? 'entry' : 'workout');
  S.deleteSession = (id) => write(() => S.userRef().collection('sessions').doc(id).delete());
  S.saveBody = (entry) => write(() => S.userRef().collection('body').doc(entry.id).set(entry), 'entry');
  S.deleteBody = (id) => write(() => S.userRef().collection('body').doc(id).delete());

  // ---- helpers ----
  S.activeSession = () => S.sessions.find((s) => s.status === 'active') || null;
  S.doneSessions = () => S.sessions.filter((s) => s.status === 'done');
  S.exPref = (exId) => ((S.profile && S.profile.exPrefs) || {})[exId] || {};
  S.setExPref = (exId, patch) => {
    const prefs = Object.assign({}, S.exPref(exId), patch);
    S.saveProfile({ exPrefs: { [exId]: prefs } });
  };
  S.exportAll = () => ({
    exportedAt: new Date().toISOString(), profile: S.profile, sessions: S.sessions, body: S.body,
  });
})();
