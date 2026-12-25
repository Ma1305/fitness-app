/* The figure: one live 3D canvas that moves to wherever a screen leaves a slot for it, small pictures for lists, and the body coloured by muscle. */
(function () {
  const F = (window.Fig = {});
  const V = 2; // raise it when the pictures in img/fig are made again: phones keep them for a year
  const pic = (name, big) => `img/fig/${big ? 'big/' : ''}${name}.webp?v=${V}`; // big: sharp enough for a large tile or the place of the live figure
  const isCustom = (ex) => !!(ex && ex.custom);

  // ---------- pictures ----------
  // cls: 's44' or 's56' for lists, 'big' for tiles over 60 points wide
  F.thumb = (ex, cls) => `<span class="tile ${cls || ''}">${!ex ? UI.icon('note') : isCustom(ex) ? F.body(F.exLevels(ex), { h: 44, view: F.side(ex) }) : `<img src="${pic(ex.id, cls === 'big')}" alt="" loading="lazy" decoding="async">`}</span>`;
  // Place for the live figure; the still picture shows until the 3D is ready, and stays when the phone cannot draw it. cls is for size and position.
  F.slot = (ex, cls) => (ex ? `<div class="fig-slot ${cls || ''}" data-fig="${UI.h(ex.id)}" role="img" aria-label="${UI.h(ex.name)}, animated">${isCustom(ex) ? '' : `<img class="poster" src="${pic(ex.id, true)}" alt="">`}<div class="fig-text"></div></div>` : '');

  // ---------- live 3D ----------
  let canvas = null, stage = null, moves = null, loading = null, cur = { slot: null, id: null }, raf = 0, last = 0, clock = 0, asked = false, goal = null, spinJob = 0, kept = null, speed = 1, touched = 0, wrong = false, drag = null, ro = null;
  const STAND = { view: [24, 4], tempo: [1.6, 0.2, 1.6, 0.2], base: { hips: [0, 0.957, 0], legs: { foot: [0.11, 0, 0], yaw: 10 }, arms: { dir: [0.24, -1, 0.02], bend: 14 } }, keys: [{}, { spine: [-2, 0, 0] }] };
  const IDLE = 30000; // the phone lies next to the bench most of the time: after this long without a touch the figure finishes its repetition and rests
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const freshCanvas = () => { const c = document.createElement('canvas'); c.className = 'fig-canvas'; c.setAttribute('aria-hidden', 'true'); c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (c !== canvas) return; stop(); if (cur.slot) cur.slot.classList.remove('live', 'wrong'); if (cur.id && stage) kept = { id: cur.id, wrong, speed, spin: stage.spin }; c.remove(); canvas = stage = loading = null; cur = { slot: null, id: null }; if (!document.hidden) setTimeout(F.sync, 300); }); return c; };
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
    const id = slot.dataset.fig, same = id === cur.id && !!stage.move; const layer = front(), other = layer !== cur.layer; if (cur.slot && cur.slot !== slot) cur.slot.classList.remove('live'); cur = { slot, id, layer }; if (same) slot.classList.add('live'); slot.insertBefore(canvas, slot.lastElementChild); touched = performance.now();
    if (!same) { clock = 0; wrong = false; speed = 1; const ex = Engine.ex(id) || {}; stage.show(moves[id] || (F.side(F.exLevels(ex)) === 'back' ? Object.assign({}, STAND, { view: [204, 4] }) : STAND), ex); asked = false; }
    if (!same || other) { spinJob++; goal = null; stage.spin = 0; stage.fitCamera(); }
    if (kept && kept.id === id) { speed = kept.speed; stage.spin = kept.spin; stage.fitCamera(); if (kept.wrong) { wrong = true; stage.mistake(true); } } kept = null; if (still.matches && !asked) clock = telling();
    size(); if (ro) ro.disconnect(); ro = new ResizeObserver(size); ro.observe(slot);
    slot.classList.toggle('wrong', wrong); label(); stage.render(clock); slot.classList.add('live'); start();
  };
  const size = () => { const s = cur.slot; if (!stage || !s || !s.clientWidth || !s.clientHeight) return; stage.resize(s.clientWidth, s.clientHeight); stage.render(clock); };
  const label = () => { const t = cur.slot && UI.q('.fig-text', cur.slot); const m = moves && moves[cur.id]; if (t) t.textContent = m && m.wrong ? m.wrong.text : ''; };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  // with Reduce Motion the figure holds the moment that shows most, until he asks for it with Play
  const telling = () => { const m = stage.motion; return m.loop ? m.length * 0.36 : m.steps[0].s + m.steps[0].h / 2; };
  F.calm = () => still.matches;
  F.play = (on) => { asked = on; if (on) { clock = 0; start(); } else stop(); };
  const start = () => { if (raf || !stage || (still.matches && !asked)) return; last = 0; raf = requestAnimationFrame(tick); };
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
  document.addEventListener('pointerdown', (e) => { const s = e.target.closest && e.target.closest('.fig-slot'); if (s && s === cur.slot && stage) { spinJob++; goal = null; drag = { x: e.clientX, spin: stage.spin }; } });
  document.addEventListener('pointermove', (e) => { if (!drag || !stage) return; stage.spin = drag.spin - (e.clientX - drag.x) * 0.6; stage.fitCamera(); if (!raf) stage.render(clock); });
  ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, () => { drag = null; }));

  const TURNS = {"back-squat":[0,180],"front-squat":[0,180],"conventional-deadlift":[0,180],"romanian-deadlift":[0,180],"bench-press":[0,180],"incline-bench-press":[0],"overhead-press":[0,180],"barbell-row":[0,180],"barbell-hip-thrust":[0,180],"dumbbell-bench-press":[90,0],"incline-dumbbell-press":[90,0],"one-arm-dumbbell-row":[0,180],"chest-supported-dumbbell-row":[90,180],"seated-dumbbell-shoulder-press":[90,0],"goblet-squat":[90,0],"dumbbell-romanian-deadlift":[90,0],"bulgarian-split-squat":[90,0],"dumbbell-walking-lunge":[90,0],"dumbbell-lateral-raise":[90,0],"dumbbell-biceps-curl":[90,0],"hammer-curl":[90,0],"dumbbell-overhead-triceps-extension":[0,270],"incline-dumbbell-fly":[90,0],"dumbbell-shrug":[90,0],"leg-press":[90],"hack-squat":[90,0],"leg-extension":[90,0],"seated-leg-curl":[90,0],"lying-leg-curl":[0,180],"lat-pulldown":[90,180],"seated-cable-row":[90,180],"machine-chest-press":[90,0],"pec-deck":[90,0],"machine-shoulder-press":[90,0],"cable-lateral-raise":[90,0],"cable-triceps-pushdown":[180,270],"cable-curl":[180,270],"face-pull":[90,180],"standing-calf-raise":[90,180],"seated-calf-raise":[180,270],"hip-abduction-machine":[90,0],"hip-adduction-machine":[90,0],"assisted-pull-up-machine":[90,180],"smith-machine-squat":[0,180],"cable-crunch":[90,180],"pallof-press":[90,0],"push-up":[90,0],"pull-up":[0,180],"chin-up":[0,180],"dip":[90,0],"inverted-row":[90,0],"plank":[90,0],"hanging-knee-raise":[90,0],"glute-bridge":[0,180],"bodyweight-squat":[90,0],"dead-bug":[90,0],"ab-wheel-rollout":[90,0],"side-plank":[90,180],"treadmill-walk":[90,0],"treadmill-incline-walk":[90,0],"treadmill-run":[90,0],"treadmill-intervals":[90,0],"stationary-bike":[90,0],"rowing-machine":[90,180],"stair-climber":[90,180],"elliptical":[180,270],"ab-crunch-machine":[90,0],"torso-rotation-machine":[90,0],"back-extension":[90,0],"machine-row":[90,180],"reverse-pec-deck":[90,180],"cable-crossover":[90,180],"cable-pull-through":[0,270],"cable-glute-kickback":[180,270],"glute-ham-raise":[90,0],"leg-press-calf-raise":[90],"smith-machine-bench-press":[0,180],"smith-machine-incline-press":[0],"t-bar-row":[90,0],"machine-preacher-curl":[90,0],"machine-triceps-extension":[0],"dip-machine":[90,0],"straight-arm-pulldown":[90,180],"close-grip-lat-pulldown":[90,180],"cable-overhead-triceps-extension":[90,0],"cable-rear-delt-fly":[90,0],"cable-woodchop":[90,0],"machine-incline-chest-press":[90,0],"machine-lateral-raise":[90,0],"sumo-deadlift":[180],"trap-bar-deadlift":[0,180],"good-morning":[0,180],"barbell-shrug":[0,180],"barbell-curl":[90,0],"ez-bar-curl":[90,0],"preacher-curl":[90,180],"skull-crusher":[90,0],"close-grip-bench-press":[0,180],"decline-bench-press":[180],"push-press":[0,180],"landmine-press":[90,0],"reverse-curl":[90,0],"arnold-press":[90,270],"dumbbell-front-raise":[90,0],"bent-over-rear-delt-fly":[90,0],"incline-dumbbell-curl":[90,0],"concentration-curl":[90,0],"dumbbell-pullover":[0,270],"dumbbell-triceps-kickback":[0,180],"dumbbell-step-up":[0,180],"dumbbell-reverse-lunge":[90,0],"dumbbell-wrist-curl":[90,0],"kettlebell-swing":[0,180],"farmers-carry":[90,0],"dumbbell-floor-press":[90,0],"crunch":[0,180],"sit-up":[0,180],"reverse-crunch":[0,180],"lying-leg-raise":[90,0],"hanging-leg-raise":[90,0],"decline-crunch":[180,270],"russian-twist":[90,0],"bicycle-crunch":[0,180],"bird-dog":[90,0],"superman":[0,180],"bodyweight-lunge":[90,0],"box-jump":[90,0],"nordic-hamstring-curl":[90,0],"copenhagen-plank":[270,180],"burpee":[90,0],"jump-rope":[90,0],"outdoor-walk":[90,0],"outdoor-run":[90,0],"outdoor-cycling":[90,0],"air-bike":[0,180],"swimming":[90,0],"ski-erg":[90,180],"hollow-hold":[90,0],"barbell-overhead-triceps-extension":[90,0],"behind-the-neck-press":[90,0],"decline-dumbbell-press":[90,0],"dumbbell-fly":[90,0],"decline-dumbbell-fly":[90,180],"machine-decline-chest-press":[0,270],"low-to-high-cable-fly":[90,0],"diamond-push-up":[90,0],"decline-push-up":[90,0],"incline-push-up":[90,0],"bench-dip":[0,270],"assisted-dip-machine":[90,180],"smith-machine-shoulder-press":[0],"seated-barbell-shoulder-press":[0],"upright-row":[90,0],"dumbbell-skull-crusher":[90,0],"dumbbell-side-bend":[90,0],"bent-over-dumbbell-row":[90,0],"machine-high-row":[90,270],"machine-lat-pulldown":[90,180],"machine-pullover":[0],"reverse-grip-lat-pulldown":[90,180],"single-arm-lat-pulldown":[90,180],"single-arm-cable-row":[90,180],"machine-back-extension":[90,0],"rack-pull":[0,180],"power-clean":[0,180],"cable-hammer-curl":[180,270],"dumbbell-preacher-curl":[90,0],"bayesian-cable-curl":[90,0],"spider-curl":[90,180],"reverse-wrist-curl":[90,0],"seated-leg-press":[60],"single-leg-press":[90,180],"pendulum-squat":[270],"belt-squat":[90,180],"dumbbell-squat":[90,0],"barbell-lunge":[0,180],"lateral-lunge":[270,0],"smith-machine-bulgarian-split-squat":[0,180],"smith-machine-romanian-deadlift":[0,180],"single-leg-romanian-deadlift":[0,180],"hip-thrust-machine":[90,0],"glute-kickback-machine":[180,270],"standing-leg-curl":[90,180],"dumbbell-calf-raise":[90,0],"mountain-climber":[90,0]};
  // controls for the exercise page; all of them do nothing until the 3D is there
  F.turn = (deg) => { if (!stage) return; const from = stage.spin, to = (goal == null ? from : goal) + deg, t0 = performance.now(), me = ++spinJob; goal = to; touched = t0; const step = (t) => { if (me !== spinJob || !stage) return; const k = Math.min(1, Math.max(0, (t - t0) / 420)); stage.spin = from + (to - from) * (1 - (1 - k) ** 3); stage.fitCamera(); if (!raf) stage.render(clock); if (k < 1) requestAnimationFrame(step); else goal = null; }; requestAnimationFrame(step); };
  // the next clear direction: the normal one, then those of TURNS (side, front or back), from which no machine hides the figure
  F.look = () => { if (!stage) return; const base = stage.az, stops = [base].concat(TURNS[cur.id] || (base < 180 ? [90, 0] : [270, 0])), now = base + (goal == null ? stage.spin : goal), off = (a) => ((a - now + 540) % 360 + 360) % 360 - 180; let i = 0; stops.forEach((a, k) => { if (Math.abs(off(a)) < Math.abs(off(stops[i]))) i = k; }); F.turn(off(stops[(i + 1) % stops.length])); };
  F.speed = (v) => { speed = v; };
  F.mistake = (on) => { if (!stage || !stage.move || !stage.move.wrong) return false; wrong = !!on; clock = 0; stage.mistake(wrong); if (still.matches && !asked) clock = telling(); label(); if (cur.slot) cur.slot.classList.toggle('wrong', wrong); if (!raf) stage.render(clock); return true; };
  F.mistakeText = (id) => { const m = moves && moves[id]; return m && m.wrong ? m.wrong.text : ''; };

  // ---------- the body, coloured by muscle ----------
  // img/fig/body.webp holds the figure from the front and the back; img/fig/muscles.webp one grey mask per muscle and side (made by tools/build-figures.js)
  const BM = { w: 300, h: 640, cols: 10, mw: 150, mh: 320, masks: [] };
  const FRONT = ['chest', 'front-delts', 'side-delts', 'biceps', 'forearms', 'abs', 'obliques', 'quads', 'hip-adductors', 'calves', 'traps', 'lats', 'triceps'], BACK = ['traps', 'rear-delts', 'side-delts', 'upper-back', 'lats', 'lower-back', 'triceps', 'forearms', 'glutes', 'hip-abductors', 'hamstrings', 'hip-adductors', 'calves', 'obliques'];
  BM.masks = FRONT.map((m) => ['front', m]).concat(BACK.map((m) => ['back', m]));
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
    for (const r in on) { const mask = a.masks[view][r], c = on[r] === 'due' ? DUE : HEAT[Math.min(4, Math.max(1, Math.round(+on[r])))]; for (let k = 0; k < mask.length; k++) { const w = mask[k] / 255; if (w < 0.02) continue; const i = k * 4; let lum = (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 176; if (lum < 0.7) lum = 0.6 + lum * 0.143; const f = Math.min(1, w * 1.15) * 0.94; for (let q = 0; q < 3; q++) d[i + q] += (c[q] * lum - d[i + q]) * f; } }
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

  // a large picture that is not on the phone yet gives way to the small one
  document.addEventListener('error', (e) => { const i = e.target; if (i && i.tagName === 'IMG' && i.src.includes('/fig/big/')) { e.stopImmediatePropagation(); i.src = i.src.replace('/fig/big/', '/fig/'); } }, true); // before ui.js hides it as broken
  // after start-up: get the 3D ready and ask the service worker to keep all pictures for the basement gym without signal
  F.preload = () => { F.load().then(() => { if (cur.slot) return; stage.show(moves['bench-press'] || STAND, {}); stage.resize(64, 64, 1); stage.render(0); }).catch(() => {}); // the first drawing prepares the graphics card, so the first figure he opens does not stutter
    loadArt().catch(() => {}); const sw = navigator.serviceWorker && navigator.serviceWorker.controller; const ids = window.EXERCISES.map((e) => e.id); if (sw) sw.postMessage({ media: ['body', 'muscles'].concat(ids).map((n) => pic(n)).concat(ids.map((n) => pic(n, true))).map((u) => new URL(u, location.href).href) }); };
})();
