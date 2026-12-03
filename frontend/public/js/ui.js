/* UI helpers: rendering, sheets, toasts, rest timer, icons. */
(function () {
  const UI = (window.UI = {});
  UI.h = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  UI.el = (id) => document.getElementById(id);
  UI.q = (sel, root) => (root || document).querySelector(sel);
  UI.qa = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  UI.icon = (name) => ({
    check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 5v14l11-7z"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    swap: '<svg viewBox="0 0 24 24"><path d="M4 7h13l-3-3M20 17H7l3 3"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3 1-6 1-9z"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4C19 15.6 12 20 12 20z"/></svg>',
    blank: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    rewind: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.6-5.900"/><path d="M4 4v4.5h4.5M12 8v4.5l3 1.800"/></svg>',
    ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 3-1.5 4.700h-5L8 10.5zM12 3v4.5M20.5 10l-4.5.5M17 19l-2.5-3.800M7 19l2.5-3.800M3.5 10l4.5.5"/></svg>',
    plan: '<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    body: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.2"/><path d="M6 9.5h12M12 9.5V15l-3 6M12 15l3 6"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.800 1.800M16.6 16.6l1.800 1.800M5.6 18.400l1.800-1.800M16.6 7.400l1.800-1.800"/></svg>',
    wrench: '<svg viewBox="0 0 24 24"><path d="M14.5 6.5a4 4 0 0 0 5 5L11 20a2.1 2.1 0 0 1-3-3l8.5-8.5"/><path d="M14.5 6.5l2-2"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    exit: '<svg viewBox="0 0 24 24"><path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5l4-4 4 4M6 11H5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1h-1"/></svg>',
  }[name] || '');

  // ---------- toast ----------
  // A popover so it shows above an open sheet (both live in the top layer); plain fixed element where popover is missing.
  let toastT = null;
  const popHide = (t) => { try { if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); } catch (e) { /* not open */ } };
  UI.toast = (msg, cls) => {
    const t = UI.el('toast'); t.textContent = msg; popHide(t);
    try { if (t.showPopover) t.showPopover(); } catch (e) { /* fall back to z-index */ }
    void t.offsetWidth; t.className = 'toast show' + (cls ? ' ' + cls : '');
    clearTimeout(toastT); toastT = setTimeout(() => { t.className = 'toast'; setTimeout(() => { if (!t.classList.contains('show')) popHide(t); }, 260); }, cls === 'pr' ? 3200 : 2200);
  };

  // ---------- sheet ----------
  let sheetClearT = null;
  UI.sheet = (html, onClose) => {
    const d = UI.el('sheet'); clearTimeout(sheetClearT);
    UI.el('sheet-body').innerHTML = html; UI._onClose = onClose || null;
    const title = UI.q('h2', d); d.setAttribute('aria-label', title ? title.textContent : 'Dialog');
    d.style.translate = '';
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    d.scrollTop = 0;
    document.body.style.overflow = 'hidden'; // a short sheet is not a scroller, so stop drags on it scrolling the page behind
  };
  UI.closeSheet = () => {
    const d = UI.el('sheet');
    if (d.open) { if (d.close) d.close(); else d.removeAttribute('open'); }
    document.body.style.overflow = '';
    // content stays for the slide-out, then goes so stale ids cannot collide with the next sheet
    clearTimeout(sheetClearT); sheetClearT = setTimeout(() => { if (!d.open) UI.el('sheet-body').innerHTML = ''; }, 400);
    if (UI._onClose) { const f = UI._onClose; UI._onClose = null; f(); }
  };
  UI.confirm = (title, body, okLabel, danger) => new Promise((res) => {
    UI.sheet(`<h2>${UI.h(title)}</h2><p class="muted">${body || ''}</p><div class="grid2"><button class="btn ghost" data-action="sheet-cancel">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-action="sheet-ok">${UI.h(okLabel || 'OK')}</button></div>`, () => res(false));
    UI._sheetResolve = (v) => { UI._onClose = null; UI.closeSheet(); res(v); };
  });
  document.addEventListener('DOMContentLoaded', () => {
    const d = UI.el('sheet'); const grab = UI.el('sheet-grab');
    d.addEventListener('cancel', (e) => { e.preventDefault(); UI.closeSheet(); });
    // tap outside closes; press and release must both be outside so a drag that ends on the backdrop does not dismiss
    const outside = (e) => { const r = d.getBoundingClientRect(); return e.clientY < r.top || e.clientX < r.left || e.clientX > r.right; };
    let pressedOutside = false;
    d.addEventListener('pointerdown', (e) => { pressedOutside = e.target === d && outside(e); });
    d.addEventListener('pointerup', (e) => { if (pressedOutside && e.target === d && outside(e)) UI.closeSheet(); pressedOutside = false; });
    let drag = null;
    grab.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, t: performance.now(), dy: 0 }; d.classList.add('dragging'); try { grab.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
    grab.addEventListener('pointermove', (e) => { if (!drag) return; drag.dy = Math.max(0, e.clientY - drag.y); d.style.translate = `0 ${drag.dy}px`; });
    const drop = () => {
      if (!drag) return;
      const speed = drag.dy / Math.max(1, performance.now() - drag.t); const close = drag.dy > 120 || (drag.dy > 40 && speed > 0.6);
      drag = null; d.classList.remove('dragging'); d.style.translate = ''; if (close) UI.closeSheet();
    };
    grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]'); if (!a) return;
      const act = a.dataset.action;
      if (act === 'sheet-cancel') return UI._sheetResolve ? UI._sheetResolve(false) : UI.closeSheet();
      if (act === 'sheet-ok') return UI._sheetResolve ? UI._sheetResolve(true) : UI.closeSheet();
      if (act === 'sheet-close') return UI.closeSheet();
      if (window.App && App.actions[act]) { e.preventDefault(); App.actions[act](a, e); }
    });
    document.addEventListener('touchstart', () => {}, { passive: true }); // lets :active styles fire on iOS
    window.addEventListener('scroll', () => document.documentElement.classList.toggle('scrolled', window.scrollY > 44), { passive: true });
  });

  // ---------- phone niceties ----------
  UI.isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  UI.standalone = () => !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  // iOS has no vibrate(); toggling a native switch control is the one haptic a web page can trigger (Safari 17.4+, felt from iOS 18)
  UI.haptic = (strong) => {
    try {
      if (navigator.vibrate) { navigator.vibrate(strong ? [14, 50, 14] : 9); return; }
      if (!UI.isIOS || !('switch' in HTMLInputElement.prototype)) return;
      const label = document.createElement('label'); label.setAttribute('aria-hidden', 'true'); label.style.display = 'none';
      const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('switch', ''); label.appendChild(input);
      document.head.appendChild(label); label.click(); if (strong) label.click(); label.remove();
    } catch (e) { /* no haptics */ }
  };
  let wake = null, wakeWanted = false;
  const acquireWake = async () => {
    if (!wakeWanted || wake || document.hidden || !('wakeLock' in navigator)) return;
    try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); if (!wakeWanted) { wake.release(); wake = null; } } catch (e) { /* denied or low battery */ }
  };
  UI.keepAwake = (on) => { wakeWanted = !!on; if (on) acquireWake(); else if (wake) { wake.release().catch(() => {}); wake = null; } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) acquireWake(); });
  // compact title bar mirrors the screen's large title and back button
  UI.syncNav = () => {
    const root = UI.el('root'); const h1 = UI.q('.topbar h1', root); UI.el('nav-title').textContent = h1 ? h1.textContent : '';
    const back = UI.q('.topbar .iconbtn[aria-label="Back"]', root); UI.el('nav-left').innerHTML = back ? back.outerHTML : '';
  };

  // ---------- rest timer ----------
  const T = (UI.timer = { end: 0, total: 0, label: '', iv: null, active: false });
  T.start = (sec, label, doneMsg) => {
    T.total = sec; T.end = Date.now() + sec * 1000; T.label = label || 'Rest'; T.doneMsg = doneMsg || null; T.active = true;
    UI.el('timerbar').classList.add('show'); document.body.classList.add('timing'); UI.el('timer-lbl').textContent = T.label;
    clearInterval(T.iv); T.iv = setInterval(T.tick, 250); T.tick();
    if ('Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (e) { /* ignore */ } }
  };
  T.tick = () => {
    const left = Math.max(0, Math.ceil((T.end - Date.now()) / 1000));
    UI.el('timer-time').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    UI.el('timer-track').style.width = `${Math.max(0, Math.min(100, (1 - left / T.total) * 100))}%`;
    if (left <= 0) T.finish();
  };
  T.adjust = (d) => { T.end += d * 1000; T.total = Math.max(1, T.total + d); if (T.end < Date.now()) T.end = Date.now(); T.tick(); };
  T.stop = () => { clearInterval(T.iv); T.iv = null; T.active = false; UI.el('timerbar').classList.remove('show'); document.body.classList.remove('timing'); };
  T.finish = () => { T.stop(); T.beep(); UI.haptic(true); if (document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(T.doneMsg || 'Rest over', { body: T.doneMsg ? '' : 'Next set.', silent: false }); } catch (e) { /* ignore */ } } UI.toast(T.doneMsg || 'Rest over — next set'); };
  T.beep = () => {
    try {
      const ctx = T.ctx || (T.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const t0 = ctx.currentTime;
      [0, 0.18, 0.36].forEach((dt) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(0.3, t0 + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.15); o.connect(g).connect(ctx.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.16); });
    } catch (e) { /* audio blocked */ }
  };
  T.unlock = () => { try { const ctx = T.ctx || (T.ctx = new (window.AudioContext || window.webkitAudioContext)()); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { /* ignore */ } };
  document.addEventListener('DOMContentLoaded', () => {
    UI.el('timer-skip').addEventListener('click', T.stop);
    UI.el('timer-plus').addEventListener('click', () => T.adjust(30));
    UI.el('timer-minus').addEventListener('click', () => T.adjust(-30));
  });

  // ---------- barbell SVG (signature) ----------
  const PLATE_COLOR = { 25: 'var(--plate-25)', 20: 'var(--plate-20)', 15: 'var(--plate-15)', 10: 'var(--plate-10)', 5: 'var(--plate-5)', 2.5: 'var(--plate-2-5)', 1.25: 'var(--plate-1-25)', 45: 'var(--plate-20)', 35: 'var(--plate-15)', 25.1: 'var(--plate-10)' };
  const plateColor = (p, units) => { if (units === 'lb') return { 45: 'var(--plate-20)', 35: 'var(--plate-15)', 25: 'var(--plate-10)', 10: 'var(--plate-5)', 5: 'var(--plate-2-5)', 2.5: 'var(--plate-1-25)' }[p] || 'var(--plate-1-25)'; return PLATE_COLOR[p] || 'var(--plate-1-25)'; };
  const plateH = (p, units) => { const max = units === 'lb' ? 45 : 25; const r = Math.min(1, Math.max(0.35, p / max)); return 22 + r * 62; };
  UI.barbellSVG = (plateInfo) => {
    if (!plateInfo) return '';
    const { perSide, units, bar } = plateInfo; const W = 320, H = 100, cy = 50;
    const barY = cy - 5;
    let x = 116; // left plates start (collar side) going outward to the left
    let plates = '';
    const draw = (p, i, side) => {
      const h = plateH(p, units); const w = p >= (units === 'lb' ? 25 : 10) ? 14 : 9;
      const px = side < 0 ? x - w : x; const y = cy - h / 2;
      plates += `<rect x="${px}" y="${y}" width="${w}" height="${h}" rx="3" fill="${plateColor(p, units)}" stroke="rgba(0,0,0,.25)"/>`;
      if (w >= 14) plates += `<text x="${px + w / 2}" y="${cy + 3}" text-anchor="middle" fill="${p === 5 || (units === 'lb' && p === 10) ? 'var(--plate-ink)' : '#fff'}" transform="rotate(-90 ${px + w / 2} ${cy + 3})">${p}</text>`;
      x += side < 0 ? -(w + 2) : w + 2;
    };
    perSide.forEach((p, i) => draw(p, i, -1));
    x = W - 116; perSide.forEach((p, i) => draw(p, i, 1));
    const empty = !perSide.length;
    return `<svg class="barbell" viewBox="0 0 ${W} ${H}" role="img" aria-label="${perSide.length ? perSide.join(' + ') + ' ' + units + ' per side' : 'Empty bar'}">
      <rect class="bar" x="6" y="${barY}" width="${W - 12}" height="10" rx="3"/>
      <rect class="bar" x="116" y="${barY - 3}" width="${W - 232}" height="16" rx="4"/>
      <rect class="collar" x="108" y="${barY - 8}" width="8" height="26" rx="2"/>
      <rect class="collar" x="${W - 116}" y="${barY - 8}" width="8" height="26" rx="2"/>
      ${plates}
      ${empty ? `<text x="${W / 2}" y="${cy + 30}" text-anchor="middle" fill="var(--ink-3)">bar only · ${bar} ${units}</text>` : ''}
    </svg>`;
  };
  UI.plateText = (p) => {
    if (!p) return '';
    const n = (v) => +v.toFixed(2); const u = p.units;
    if (p.belowBar) return `${n(p.total)} ${u} is below the ${p.bar} ${u} bar`;
    if (!p.perSide.length) return `${n(p.total)} ${u} = empty ${p.bar} ${u} bar`;
    const side = n(p.perSide.reduce((a, x) => a + x, 0));
    const list = p.perSide.length > 1 ? ` (${p.perSide.join(p.perSide.length > 3 ? '+' : ' + ')})` : '';
    return `${n(p.total)} ${u} total = ${p.bar} ${u} bar + ${side} ${u} per side${list}` + (p.short ? `, ${p.short} ${u} short` : '');
  };

  // ---------- misc ----------
  UI.fmtDate = (ymd, opts) => { try { return Engine.parse(ymd).toLocaleDateString(undefined, opts || { weekday: 'short', month: 'short', day: 'numeric' }); } catch (e) { return ymd; } };
  UI.fmtDur = (min) => (min == null ? '—' : min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${min % 60}m`);
  UI.exImg = (ex, frame) => (ex && ex.img ? `img/ex/${ex.img}/${frame || 0}.jpg` : 'icons/placeholder.svg');
  UI.frames = (ex) => (ex && ex.img
    ? `<div class="frames" data-frames><img src="${UI.exImg(ex, 0)}" alt="${UI.h(ex.name)} start position" loading="lazy"><img class="b" src="${UI.exImg(ex, 1)}" alt="${UI.h(ex.name)} end position" loading="lazy"><span class="tag">start ⇄ end</span></div>`
    : `<div class="frames noimg"><span class="faint small">No photo for this one yet. The cues below describe the movement.</span></div>`);
  UI.animateFrames = (root) => { UI.qa('[data-frames]', root).forEach((f) => { if (f._iv) clearInterval(f._iv); f._iv = setInterval(() => f.classList.toggle('alt'), 1100); }); };
  UI.download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  UI.muscleTags = (ex) => `<div class="muscle-tags">${(ex.primary || []).map((m) => `<span class="p">${m}</span>`).join('')}${(ex.secondary || []).map((m) => `<span>${m}</span>`).join('')}</div>`;
})();
