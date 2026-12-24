/* The figure: one live 3D canvas that moves to wherever a screen leaves a slot for it, small pictures for lists, and the body coloured by muscle. */
(function () {
  const F = (window.Fig = {});
  const V = 1; // raise it when the pictures in img/fig are made again: phones keep them for a year
  const pic = (name) => `img/fig/${name}.webp?v=${V}`;
  const isCustom = (ex) => !!(ex && ex.custom);

  // ---------- pictures ----------
  F.thumb = (ex, cls) => `<span class="tile ${cls || ''}">${!ex ? UI.icon('note') : isCustom(ex) ? F.body(F.exLevels(ex), { h: 44, view: F.side(ex) }) : `<img src="${pic(ex.id)}" alt="" loading="lazy" decoding="async">`}</span>`;
  // Place for the live figure; the still picture shows until the 3D is ready, and stays when the phone cannot draw it. cls is for size and position.
  F.slot = (ex, cls) => (ex ? `<div class="fig-slot ${cls || ''}" data-fig="${UI.h(ex.id)}" role="img" aria-label="${UI.h(ex.name)}, animated">${isCustom(ex) ? '' : `<img class="poster" src="${pic(ex.id)}" alt="">`}<div class="fig-text"></div></div>` : '');

  // ---------- live 3D ----------
  let canvas = null, stage = null, moves = null, loading = null, cur = { slot: null, id: null }, raf = 0, last = 0, clock = 0, speed = 1, touched = 0, wrong = false, drag = null, ro = null;
  const STAND = { view: [24, 4], tempo: [1.6, 0.2, 1.6, 0.2], base: { hips: [0, 0.957, 0], legs: { foot: [0.11, 0, 0], yaw: 10 }, arms: { dir: [0.24, -1, 0.02], bend: 14 } }, keys: [{}, { spine: [-2, 0, 0] }] };
  const IDLE = 30000; // the phone lies next to the bench most of the time: after this long without a touch the figure finishes its repetition and rests
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const freshCanvas = () => { const c = document.createElement('canvas'); c.className = 'fig-canvas'; c.setAttribute('aria-hidden', 'true'); c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); c.remove(); canvas = stage = loading = null; cur = { slot: null, id: null }; if (!document.hidden) setTimeout(F.sync, 300); }); return c; };
  F.load = () => loading || (loading = Promise.all([import('./figure/stage.js'), import('./figure/moves.js')]).then(async ([s, m]) => { moves = m.MOVES; canvas = freshCanvas(); stage = new s.Stage({ canvas }); await stage.ready; }).catch((e) => { console.warn('figure', e); loading = stage = null; throw e; }));

  // the slot the owner is looking at: only the topmost layer counts
  const front = () => { const s = UI.el('sheet'), p = UI.el('page'); return s.open && (!p.open || s.dataset.overPage) ? s : p.open ? p : UI.el('root'); };
  F.sync = () => {
    F.paint(); const slot = document.hidden ? null : UI.qa('.fig-slot', front()).find((el) => el.getClientRects().length);
    if (!slot) { stop(); return; }
    if (slot === cur.slot && slot.dataset.fig === cur.id && stage) { start(); return; }
    F.load().then(() => { if (slot.isConnected && slot === UI.qa('.fig-slot', front()).find((el) => el.getClientRects().length)) place(slot); }, () => slot.classList.add('still'));
  };
  const place = (slot) => {
    const id = slot.dataset.fig, same = id === cur.id && !!stage.move; if (cur.slot && cur.slot !== slot) cur.slot.classList.remove('live'); cur = { slot, id }; if (same) slot.classList.add('live'); slot.insertBefore(canvas, slot.lastElementChild); touched = performance.now();
    if (!same) { clock = 0; wrong = false; speed = 1; const ex = Engine.ex(id) || {}; stage.show(moves[id] || (F.side(F.exLevels(ex)) === 'back' ? Object.assign({}, STAND, { view: [204, 4] }) : STAND), ex); }
    size(); if (ro) ro.disconnect(); ro = new ResizeObserver(size); ro.observe(slot);
    slot.classList.toggle('wrong', wrong); label(); stage.render(clock); slot.classList.add('live'); start();
  };
  const size = () => { const s = cur.slot; if (!stage || !s || !s.clientWidth || !s.clientHeight) return; stage.resize(s.clientWidth, s.clientHeight); stage.render(clock); };
  const label = () => { const t = cur.slot && UI.q('.fig-text', cur.slot); const m = moves && moves[cur.id]; if (t) t.textContent = m && m.wrong ? m.wrong.text : ''; };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  const start = () => { if (raf || !stage || still.matches) return; last = 0; raf = requestAnimationFrame(tick); };
  const tick = (now) => {
    raf = requestAnimationFrame(tick); if (!last) last = now - 34; if (now - last < 30) return; // 30 pictures a second look the same on a slow lift and halve the battery use
    const before = clock; clock += Math.min(0.1, (now - last) / 1000) * speed; last = now;
    const len = stage.motion.length; if (now - touched > IDLE && Math.floor(clock / len) > Math.floor(before / len)) { clock = 0; stage.render(0); stop(); return; }
    if (cur.slot && !cur.slot.isConnected) { stop(); return; }
    stage.render(clock);
  };
  const wake = () => { touched = performance.now(); if (!raf && cur.slot && cur.slot.isConnected && !document.hidden) F.sync(); };
  document.addEventListener('pointerdown', wake, { passive: true, capture: true }); document.addEventListener('scroll', wake, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else F.sync(); });

  // drag sideways to walk around the figure
  document.addEventListener('pointerdown', (e) => { const s = e.target.closest && e.target.closest('.fig-slot'); if (s && s === cur.slot && stage) drag = { x: e.clientX, spin: stage.spin }; });
  document.addEventListener('pointermove', (e) => { if (!drag || !stage) return; stage.spin = drag.spin - (e.clientX - drag.x) * 0.6; stage.fitCamera(); if (!raf) stage.render(clock); });
  ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, () => { drag = null; }));

  // controls for the exercise page; all of them do nothing until the 3D is there
  F.turn = (deg) => { if (!stage) return; const from = stage.spin, to = from + deg, t0 = performance.now(); touched = t0; const step = (t) => { const k = Math.min(1, (t - t0) / 420); stage.spin = from + (to - from) * (1 - (1 - k) ** 3); stage.fitCamera(); if (!raf) stage.render(clock); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
  F.speed = (v) => { speed = v; };
  F.mistake = (on) => { if (!stage || !stage.move || !stage.move.wrong) return false; wrong = !!on; clock = 0; stage.mistake(wrong); label(); if (cur.slot) cur.slot.classList.toggle('wrong', wrong); if (!raf) stage.render(clock); return true; };
  F.mistakeText = (id) => { const m = moves && moves[id]; return m && m.wrong ? m.wrong.text : ''; };

  // ---------- the body, coloured by muscle ----------
  // img/fig/body.webp holds the figure from the front and the back; img/fig/muscles.webp one grey mask per muscle and side (made by tools/build-figures.js)
  const BM = { w: 300, h: 640, cols: 10, mw: 150, mh: 320, masks: [] };
  const FRONT = ['chest', 'front-delts', 'side-delts', 'biceps', 'forearms', 'abs', 'obliques', 'quads', 'hip-adductors', 'calves', 'traps', 'lats', 'triceps'], BACK = ['traps', 'rear-delts', 'side-delts', 'upper-back', 'lats', 'lower-back', 'triceps', 'forearms', 'glutes', 'hip-abductors', 'hamstrings', 'hip-adductors', 'calves', 'obliques'];
  BM.masks = FRONT.map((m) => ['front', m]).concat(BACK.map((m) => ['back', m]));
  F.BM = BM;
  const REGIONS = { back: ['lats', 'upper-back', 'traps'], shoulders: ['front-delts', 'side-delts', 'rear-delts'], 'upper-back': ['upper-back', 'traps'], core: ['abs', 'obliques'] };
  const HEAT = [null, [243, 185, 167], [242, 128, 95], [255, 90, 54], [196, 32, 58]], DUE = [58, 132, 236];
  const rank = (v) => (v === 'due' ? 0.5 : +v || 0);

  // how strongly to colour each muscle: 1 (a little) to 4 (a lot); 'due' paints it blue
  F.level = (sets) => (sets >= 16 ? 4 : sets >= 7 ? 3 : sets >= 3 ? 2 : sets > 0 ? 1 : 0);
  F.exLevels = (ex) => { const o = {}; (ex.secondary || []).forEach((m) => { o[m] = 1; }); (ex.primary || []).forEach((m) => { o[m] = 3; }); return o; };
  // hard sets per muscle over some sessions (secondary muscles count half), then as levels
  F.muscleSets = (sessions) => { const v = {}; for (const s of sessions) for (const x of s.exercises || []) { const ex = Engine.ex(x.exId); if (!ex || ex.equipment === 'cardio' || /^From /.test(x.note || '')) continue; const n = (x.sets || []).filter((t) => t.done && t.type !== 'warm').length; if (!n) continue; (ex.primary || []).forEach((m) => { v[m] = (v[m] || 0) + n; }); (ex.secondary || []).forEach((m) => { if (!(ex.primary || []).includes(m) && !(/push/.test(ex.movement) && Engine.groupsOf({ primary: [m] })[0] === 'back')) v[m] = (v[m] || 0) + n / 2; }); } return v; };
  F.levels = (sessions) => { const v = F.muscleSets(sessions), o = {}; for (const m in v) o[m] = F.level(v[m] * (sessions.length > 1 ? 1 : 2.4)); return o; }; // one session: 3 sets already count as worked
  // the side that shows more of the coloured muscles
  F.side = (exOrLevels) => { const l = exOrLevels.primary ? F.exLevels(exOrLevels) : exOrLevels; const BEHIND = ['back', 'lats', 'upper-back', 'lower-back', 'rear-delts', 'triceps', 'glutes', 'hamstrings', 'calves']; let f = 0, b = 0; for (const m in l) { const r = rank(l[m]); if (BEHIND.includes(m)) b += r; else f += r; } return b > f ? 'back' : 'front'; };

  // F.body({ chest: 3, back: 'due' }, { view: 'front' | 'back', h: css height, cls }) -> html. Keys are library muscles or engine groups.
  F.body = (levels, o) => { const p = Object.assign({ view: 'front', h: 220, cls: '' }, o); const key = Object.keys(levels || {}).filter((m) => levels[m]).map((m) => `${m}:${levels[m]}`).join(','); return `<canvas class="bm ${p.cls}" data-bm="${key}" data-view="${p.view}" style="height:${p.h}px;width:${Math.round((p.h * BM.w) / BM.h)}px" aria-hidden="true"></canvas>`; };
  F.pair = (levels, o) => `<div class="bm-pair">${F.body(levels, Object.assign({}, o, { view: 'front' }))}${F.body(levels, Object.assign({}, o, { view: 'back' }))}</div>`;

  let art = null, artJob = null; // pixels of both pictures, at full and at half size
  const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const pixels = (img, x, y, w, h, tw, th) => { const c = document.createElement('canvas'); c.width = tw; c.height = th; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h, 0, 0, tw, th); return g.getImageData(0, 0, tw, th).data; };
  const loadArt = () => artJob || (artJob = Promise.all([picture(pic('body')), picture(pic('muscles'))]).then(([b, m]) => {
    const at = (w, h) => { const base = { front: pixels(b, 0, 0, BM.w, BM.h, w, h), back: pixels(b, BM.w, 0, BM.w, BM.h, w, h) }; const masks = { front: {}, back: {} }; BM.masks.forEach(([side, name], i) => { const d = pixels(m, (i % BM.cols) * BM.mw, Math.floor(i / BM.cols) * BM.mh, BM.mw, BM.mh, w, h); const a = new Uint8Array(w * h); for (let k = 0; k < a.length; k++) a[k] = d[k * 4]; masks[side][name] = a; }); return { w, h, base, masks }; };
    art = { full: at(BM.w, BM.h), half: at(BM.w / 2, BM.h / 2) };
  }).catch((e) => { artJob = null; throw e; }));
  // the colour keeps the shading of the figure; dark cloth is lifted, or the shorts would swallow it
  const compose = (a, view, levels) => {
    const src = a.base[view], out = new ImageData(new Uint8ClampedArray(src), a.w, a.h), d = out.data; const on = {};
    for (const m in levels) for (const r of REGIONS[m] || [m]) if (a.masks[view][r] && rank(levels[m]) > rank(on[r])) on[r] = levels[m];
    for (const r in on) { const mask = a.masks[view][r], c = on[r] === 'due' ? DUE : HEAT[Math.min(4, Math.max(1, Math.round(+on[r])))]; for (let k = 0; k < mask.length; k++) { const w = mask[k] / 255; if (w < 0.02) continue; const i = k * 4; let lum = (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 176; if (lum < 0.7) lum = 0.42 + lum * 0.4; const f = Math.min(1, w * 1.15) * 0.94; for (let q = 0; q < 3; q++) d[i + q] += (c[q] * lum - d[i + q]) * f; } }
    return out;
  };
  const parse = (key) => Object.fromEntries(key.split(',').filter(Boolean).map((p) => { const i = p.lastIndexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; }));
  const scratch = document.createElement('canvas');
  const paintOne = (c) => {
    const H = Math.round(c.clientHeight * Math.min(3, devicePixelRatio || 1)); if (!H) return; const key = `${c.dataset.view}|${c.dataset.bm}|${H}`; if (c.dataset.drawn === key) return;
    const a = H > BM.h * 0.55 ? art.full : art.half; scratch.width = a.w; scratch.height = a.h; scratch.getContext('2d').putImageData(compose(a, c.dataset.view, parse(c.dataset.bm)), 0, 0);
    c.height = H; c.width = Math.round((H * BM.w) / BM.h); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(scratch, 0, 0, c.width, c.height); c.dataset.drawn = key;
  };
  // long lists only paint what is about to be seen
  const near = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && art) { near.unobserve(e.target); paintOne(e.target); } }), { rootMargin: '400px' }) : null;
  F.paint = (root) => { const list = UI.qa('canvas.bm', root).filter((c) => !c.dataset.drawn || !c.dataset.drawn.startsWith(`${c.dataset.view}|${c.dataset.bm}|`)); if (list.length) loadArt().then(() => list.forEach((c) => { if (!c.isConnected) return; if (near && list.length > 10) near.observe(c); else paintOne(c); }), () => {}); };
  // muscle group under a tap on a body, or null: F.muscleAt(event)
  F.muscleAt = (e) => { const c = e.target.closest && e.target.closest('canvas.bm'); if (!c || !art) return null; const r = c.getBoundingClientRect(), a = art.half, side = a.masks[c.dataset.view]; const px = ((e.clientX - r.left) / r.width) * a.w, py = ((e.clientY - r.top) / r.height) * a.h; let best = null, top = 40; for (const m in side) { let v = 0; for (let dy = -8; dy <= 8; dy += 4) for (let dx = -8; dx <= 8; dx += 4) { const x = Math.round(px + dx), y = Math.round(py + dy); if (x >= 0 && y >= 0 && x < a.w && y < a.h) v = Math.max(v, side[m][y * a.w + x] - (Math.abs(dx) + Math.abs(dy)) * 6); } if (v > top) { top = v; best = m; } } return best ? { traps: 'back', shins: null }[best] || Engine.groupsOf({ primary: [best] })[0] || null : null; };

  // after start-up: get the 3D ready and ask the service worker to keep all pictures for the basement gym without signal
  F.preload = () => { F.load().then(() => { if (cur.slot) return; stage.show(moves['bench-press'] || STAND, {}); stage.resize(64, 64, 1); stage.render(0); }).catch(() => {}); // the first drawing prepares the graphics card, so the first figure he opens does not stutter
    loadArt().catch(() => {}); const sw = navigator.serviceWorker && navigator.serviceWorker.controller; if (sw) sw.postMessage({ media: ['body', 'muscles'].concat(window.EXERCISES.map((e) => e.id)).map((n) => new URL(pic(n), location.href).href) }); };
})();
