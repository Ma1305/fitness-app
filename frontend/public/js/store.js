/* Firebase Auth + Firestore (offline-first). Data lives under users/{uid}; weights are stored in kg. */
(function () {
  const S = (window.Store = {
    user: null, profile: null, sessions: [], body: [], ready: false,
    _subs: [], _handlers: {}, online: navigator.onLine,
  });
  firebase.initializeApp(window.FIREBASE_CONFIG);
  const auth = firebase.auth();
  const db = firebase.firestore();
  // Local development against the Firebase emulators: open the app with ?emu=1 (or set localStorage.emu = '1').
  let useEmu = false; try { useEmu = /[?&]emu=1/.test(location.search) || localStorage.getItem('emu') === '1'; if (/[?&]emu=0/.test(location.search)) { localStorage.removeItem('emu'); useEmu = false; } if (/[?&]emu=1/.test(location.search)) localStorage.setItem('emu', '1'); } catch (e) { /* ignore */ }
  if (useEmu) { auth.useEmulator('http://' + location.hostname + ':9099', { disableWarnings: true }); db.useEmulator(location.hostname, 8080); S.emulated = true; console.info('Using Firebase emulators'); }
  try { db.enablePersistence({ synchronizeTabs: true }).catch((e) => console.warn('persistence:', e.code)); } catch (e) { /* ignore */ }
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
  S.userRef = () => db.collection('users').doc(S.user.uid);
  S.newId = () => db.collection('_').doc().id;

  S.start = (user) => {
    S.stop(); S.user = user; S.ready = false;
    let gotProfile = false, gotSessions = false, gotBody = false;
    const check = () => { if (gotProfile && gotSessions && gotBody && !S.ready) { S.ready = true; S.emit('ready'); } };
    S._subs.push(S.userRef().onSnapshot((snap) => {
      S.profile = snap.exists ? snap.data() : null; gotProfile = true; check(); S.emit('profile', S.profile);
    }, (err) => { console.error('profile', err); S.emit('error', err); }));
    S._subs.push(S.userRef().collection('sessions').orderBy('date', 'desc').limit(1000).onSnapshot((snap) => {
      S.sessions = snap.docs.map((d) => d.data()); gotSessions = true; check(); S.emit('sessions', S.sessions);
    }, (err) => { console.error('sessions', err); S.emit('error', err); }));
    S._subs.push(S.userRef().collection('body').orderBy('date', 'desc').limit(1000).onSnapshot((snap) => {
      S.body = snap.docs.map((d) => d.data()); gotBody = true; check(); S.emit('body', S.body);
    }, (err) => { console.error('body', err); S.emit('error', err); }));
  };
  S.stop = () => { S._subs.forEach((u) => u()); S._subs = []; S.user = null; S.profile = null; S.sessions = []; S.body = []; S.ready = false; };

  // ---- writes (never awaited by UI: offline writes resolve only once synced) ----
  S.saveProfile = (patch) => S.userRef().set(patch, { merge: true }).catch((e) => S.emit('error', e));
  S.setProfile = (doc) => S.userRef().set(doc).catch((e) => S.emit('error', e));
  S.saveSession = (session) => S.userRef().collection('sessions').doc(session.id).set(session).catch((e) => S.emit('error', e));
  S.deleteSession = (id) => S.userRef().collection('sessions').doc(id).delete().catch((e) => S.emit('error', e));
  S.saveBody = (entry) => S.userRef().collection('body').doc(entry.id).set(entry).catch((e) => S.emit('error', e));
  S.deleteBody = (id) => S.userRef().collection('body').doc(id).delete().catch((e) => S.emit('error', e));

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
