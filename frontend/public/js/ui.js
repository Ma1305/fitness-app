/* Shared interface pieces: icons, toast, sheets and pages, keyboard handling, countdown, formatting. */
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
    chevd: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    pencil: '<svg viewBox="0 0 24 24"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8.5 19z"/><path d="M14.5 6.5l3 3"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M8.5 9h7M8.5 12.5h4"/></svg>',
    trophy: '<svg viewBox="0 0 24 24"><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5a3.5 3.5 0 0 0 3.5 4M16 6h3.5A3.5 3.5 0 0 1 16 10M12 14v4M8.5 20h7"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5l4-4 4 4M6 11H5a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7a1 1 0 0 0-1-1h-1"/></svg>',
  }[name] || '');

  // ---------- toast ----------
  // A popover, so it shows above an open sheet (both live in the top layer); plain fixed element where popover is missing.
  // act: { label, run } adds one button, e.g. Undo, and keeps the message up longer
  let toastT = null;
  const popHide = (t) => { try { if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); } catch (e) { /* not open */ } };
  const popShow = (t) => { try { if (t.showPopover) t.showPopover(); } catch (e) { /* fall back to z-index */ } };
  // everything outside an open dialog cannot be tapped, so the message moves into the topmost one
  const topDialog = () => { const s = UI.el('sheet'), p = UI.el('page'); return s.open && (!p.open || s.dataset.overPage) ? s : p.open ? p : document.body; };
  const moveToast = () => { const t = UI.el('toast'), to = topDialog(); if (t.parentNode === to) return; const on = t.classList.contains('show'); popHide(t); to.appendChild(t); if (on) popShow(t); };
  UI.toast = (msg, cls, act) => {
    const t = UI.el('toast'), base = `toast ${cls || ''}${act ? ' act' : ''}`; t.textContent = msg; popHide(t); moveToast();
    if (act) { const b = document.createElement('button'); b.textContent = act.label; b.addEventListener('click', () => { hide(); act.run(); }); t.appendChild(b); }
    const hide = () => { clearTimeout(toastT); t.className = base; setTimeout(() => { if (!t.classList.contains('show')) popHide(t); }, 260); };
    t.className = base; popShow(t); void t.offsetWidth; t.className = `${base} show`; clearTimeout(toastT); toastT = setTimeout(hide, act ? 6000 : 2400);
  };

  // ---------- sheet, page, question ----------
  const show = (d) => { if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); } };
  const hide = (d) => { if (d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } };
  const blurField = () => { const a = document.activeElement; if (a && a.matches && a.matches('input, textarea')) a.blur(); };
  const NO_KEYBOARD = /^(button|checkbox|color|date|datetime-local|file|month|radio|range|reset|submit|time|week)$/;
  UI.typing = (a = document.activeElement) => !!a && !a.readOnly && !a.disabled && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !NO_KEYBOARD.test(a.type)));
  // The second half of a double tap lands on whatever the first half has just opened, closed or moved there. UI.changed() marks such a moment: a tap that begins in the same spot within a third of a second
  // is swallowed to its end, however long the finger stays. more: milliseconds on top, for something that glides away.
  let changedAt = -1000, tapAt = { x: 0, y: 0 }, spot = tapAt, dead = false; UI.changed = (more) => { changedAt = performance.now() + (more || 0); spot = tapAt; };
  const again = (e) => e.timeStamp - changedAt < 350 && Math.hypot(e.clientX - spot.x, e.clientY - spot.y) < 40;
  ['pointerdown', 'pointerup', 'mousedown', 'click'].forEach((n) => document.addEventListener(n, (e) => {
    if (!e.isTrusted || (n === 'click' && !e.detail)) return; // a click without detail is the Enter key, not a finger
    if (n === 'pointerdown') dead = again(e);
    if (dead || again(e)) { e.stopPropagation(); if (n === 'click' || n === 'mousedown') e.preventDefault(); } else if (n === 'pointerdown') tapAt = { x: e.clientX, y: e.clientY };
  }, true));
  // Pages stack in one dialog and there is one sheet, so the sheet lies above all of them or right under those opened from it (page.over). data-over-page tells fig.js and the messages which one is on top.
  const order = () => { const s = UI.el('sheet'), p = pages[pages.length - 1]; s.dataset.overPage = s.open && p && !p.over ? '1' : ''; };
  let pageY = null; // iOS may scroll the screen behind to show a field in a dialog: put it back when the last one closes
  const lockScroll = () => { const on = UI.el('sheet').open || UI.el('page').open; document.body.style.overflow = on ? 'hidden' : ''; if (on) { if (pageY == null) pageY = window.scrollY; } else if (pageY != null) { if (Math.abs(window.scrollY - pageY) > 1) window.scrollTo(0, pageY); pageY = null; } moveToast(); if (window.Fig) Fig.sync(); };

  // Sheet from below. opts: tall = one fixed height while its content changes (search lists), cls = extra class, locked = no closing by tapping outside or dragging, keep = keep the scroll position
  let sheetClearT = null, falling = null; // falling: the sheet is sliding out after he let go of it
  UI.sheet = (html, onClose, opts) => {
    const d = UI.el('sheet'), o = opts || {}; clearTimeout(sheetClearT); if (falling) { falling.cancel(); falling = null; } const old = UI._onClose; UI._onClose = null; if (d.open && old) old();
    const at = o.keep && UI.q('.sheet-scroll, .body', d) ? UI.q('.sheet-scroll, .body', d).scrollTop : 0;
    UI.el('sheet-body').innerHTML = html; UI._onClose = onClose || null; d.className = 'sheet' + (o.tall ? ' tall' : '') + (o.cls ? ' ' + o.cls : ''); d.dataset.locked = o.locked ? '1' : '';
    const title = UI.q('h2', d); d.setAttribute('aria-label', o.label || (title ? title.textContent : 'Dialog'));
    if (d.open && pages.length && pages[pages.length - 1].over) hide(d); // it lies under that page: bring it to the front
    if (!d.open || !o.keep) UI.changed();
    d.style.translate = ''; if (!d.open) pages.forEach((p) => { p.over = false; });
    show(d); order(); (UI.q('.sheet-scroll', d) || UI.el('sheet-body')).scrollTop = at; lockScroll();
  };
  UI.closeSheet = () => {
    const d = UI.el('sheet'); if (!d.open) return; blurField(); UI.changed(); hide(d); pages.forEach((p) => { p.over = false; }); order();
    // the content stays until the next task so a handler still running can read it, then goes: stale ids must not collide with the next sheet
    clearTimeout(sheetClearT); sheetClearT = setTimeout(() => { if (!d.open) UI.el('sheet-body').innerHTML = ''; }, 0); lockScroll();
    if (UI._onClose) { const f = UI._onClose; UI._onClose = null; f(); }
  };
  UI.sheetOpen = () => UI.el('sheet').open;

  // Full-screen page over everything (exercise detail, one session, finish). Pages stack: closing one shows the one below, at the same scroll position.
  // The one below was only covered, so it does not slide in a second time. draw() returns the html and runs again on UI.repage(). opts: mount(root), onClose, up = slides up instead of in from the right, foot = has a .foot-bar
  const pages = [];
  const drawPage = (anim) => {
    const d = UI.el('page'), p = pages[pages.length - 1], o = p.opts; const body = UI.el('page-body'); d.className = 'page' + (o.up ? ' up' : '') + (o.foot ? ' has-foot' : '') + (o.cls ? ' ' + o.cls : '');
    body.innerHTML = p.draw(); const title = UI.q('h1, h2', body); d.setAttribute('aria-label', o.label || (title ? title.textContent : 'Page'));
    if (anim) { d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; }
    if (o.mount) o.mount(body); d.scrollTop = p.top || 0; if (window.Fig) Fig.sync();
  };
  UI.page = (draw, opts) => {
    const d = UI.el('page'), sheet = UI.el('sheet'); if (pages.length) pages[pages.length - 1].top = d.scrollTop; blurField();
    const over = sheet.open; if (over && d.open) hide(d); // reopen above the sheet
    pages.push({ draw, opts: opts || {}, over, top: 0 }); const was = d.open; show(d); order(); drawPage(was); UI.changed(); lockScroll();
  };
  UI.closePage = () => {
    const d = UI.el('page'), p = pages.pop(); if (!p) return; blurField(); UI.changed();
    const under = pages[pages.length - 1], swap = p.over && !(under && under.over); if (!under || swap) hide(d);
    if (under) { if (swap) { const s = UI.el('sheet'); show(d); if (s.open) { hide(s); show(s); } [d, s].forEach((x) => x.getAnimations({ subtree: true }).forEach((a) => { if (a.effect.target === x) a.finish(); })); } order(); drawPage(); } else { order(); UI.el('page-body').innerHTML = ''; }
    lockScroll(); if (p.opts.onClose) p.opts.onClose();
  };
  UI.closeAll = () => { UI.closeSheet(); while (pages.length) UI.closePage(); };
  UI.repage = () => { if (!pages.length) return; pages[pages.length - 1].top = UI.el('page').scrollTop; const back = UI.keepTyped(UI.el('page-body')); drawPage(); back(); };
  UI.pageOpen = () => pages.length > 0;
  // Redrawing replaces every field: call this first, then the function it returns to put unsaved typing and the cursor back (fields are drawn with their stored value, so value !== defaultValue means typed)
  UI.keepTyped = (root) => {
    const typed = UI.qa('input[id], textarea[id]', root).filter((el) => el.type !== 'checkbox' && el.value !== el.defaultValue).map((el) => [el.id, el.value]); const a = document.activeElement; const id = a && a !== document.body && root.contains(a) ? a.id : ''; const at = id && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
    return () => { typed.forEach(([k, v]) => { const el = UI.el(k); if (el) el.value = v; }); const el = id && UI.el(id); if (el) { el.focus({ preventScroll: true }); if (at) try { el.setSelectionRange(at[0], at[1]); } catch (e) { /* not a text field */ } } };
  };

  // Question with two answers, above everything else. Resolves true only for the main button.
  UI.confirm = (title, body, okLabel, danger, cancelLabel) => new Promise((res) => {
    const d = UI.el('ask'); blurField(); d.setAttribute('aria-label', title);
    d.innerHTML = `<h2>${UI.h(title)}</h2><p>${body || ''}</p><div class="stack"><button class="btn ${danger ? 'bad' : ''}" data-ask="1">${UI.h(okLabel || 'OK')}</button><button class="btn q" data-ask="">${UI.h(cancelLabel || 'Cancel')}</button></div>`;
    const end = (v) => { d.onclick = d.oncancel = null; UI.changed(); hide(d); res(v); };
    d.onclick = (e) => { const b = e.target.closest('[data-ask]'); if (b) end(!!b.dataset.ask); }; d.oncancel = (e) => { e.preventDefault(); end(false); }; show(d); UI.changed();
  });

  document.addEventListener('DOMContentLoaded', () => {
    const d = UI.el('sheet'); const grab = UI.el('sheet-grab');
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (!d.dataset.locked) UI.closeSheet(); });
    UI.el('page').addEventListener('cancel', (e) => { e.preventDefault(); UI.closePage(); });
    // tap outside closes; press and release must both be outside so a drag that ends on the backdrop does not dismiss
    const outside = (e) => { const r = d.getBoundingClientRect(); return e.clientY < r.top || e.clientX < r.left || e.clientX > r.right; };
    let pressedOutside = false;
    d.addEventListener('pointerdown', (e) => { pressedOutside = e.target === d && outside(e); });
    d.addEventListener('pointerup', (e) => { if (pressedOutside && e.target === d && outside(e) && !d.dataset.locked) UI.closeSheet(); pressedOutside = false; });
    let drag = null;
    grab.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, t: performance.now(), dy: 0 }; try { grab.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
    grab.addEventListener('pointermove', (e) => { if (!drag) return; drag.dy = Math.max(0, e.clientY - drag.y); d.style.translate = `0 ${drag.dy}px`; });
    const drop = () => {
      if (!drag) return;
      const speed = drag.dy / Math.max(1, performance.now() - drag.t); const close = !d.dataset.locked && (drag.dy > 120 || (drag.dy > 40 && speed > 0.6));
      const y = drag.dy; drag = null; d.style.translate = ''; if (y < 3 || matchMedia('(prefers-reduced-motion: reduce)').matches) { if (close) UI.closeSheet(); return; }
      if (!close) { d.animate([{ translate: `0 ${y}px` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)' }); return; }
      blurField(); const a = (falling = d.animate([{ translate: `0 ${y}px` }, { translate: '0 100%' }], { duration: 180, easing: 'ease-in', fill: 'forwards' })); a.onfinish = () => { if (falling !== a) return; falling = null; UI.closeSheet(); a.cancel(); }; // on down from where his finger left it
    };
    grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);
    // pages close like iPhone screens: drag in from the left edge
    const pg = UI.el('page'); let edge = null;
    pg.addEventListener('scroll', () => { pg.dataset.scrolled = pg.scrollTop > 8 ? '1' : ''; }, { passive: true });
    pg.addEventListener('touchstart', (e) => { const t = e.touches[0]; edge = e.touches.length === 1 && t.clientX < 26 && !(pages.length && pages[pages.length - 1].opts.up) ? { x: t.clientX, y: t.clientY, dx: 0, t: performance.now() } : null; }, { passive: true });
    pg.addEventListener('touchmove', (e) => { if (!edge) return; const t = e.touches[0]; edge.dx = Math.max(0, t.clientX - edge.x); if (edge.dx < 12 && Math.abs(t.clientY - edge.y) > 14) { edge = null; pg.style.translate = ''; return; } if (edge.dx > 8) pg.style.translate = `${edge.dx}px 0`; }, { passive: true });
    const letGo = () => { if (!edge) return; const go = edge.dx > 110 || (edge.dx > 45 && edge.dx / (performance.now() - edge.t) > 0.5); edge = null; pg.style.translate = ''; if (go) UI.closePage(); };
    pg.addEventListener('touchend', letGo); pg.addEventListener('touchcancel', letGo);
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]'); if (!a || a.disabled) return; const act = a.dataset.action;
      if (act === 'sheet-close') return UI.closeSheet();
      if (act === 'page-close') return UI.closePage();
      if (window.App && App.actions[act]) { e.preventDefault(); App.actions[act](a, e); }
    });
    document.addEventListener('touchstart', () => { touchAt = performance.now(); }, { passive: true }); // having a listener also lets :active styles fire on iOS
    document.addEventListener('error', (e) => { if (e.target.matches && e.target.matches('.tile img, .poster')) e.target.style.visibility = 'hidden'; }, true); // no broken-picture sign when a picture is not on the phone yet
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target.matches && e.target.matches('input[enterkeyhint="done"]')) e.target.blur(); }); // the blue key of the keyboard says Done
    const R = document.documentElement;
    window.addEventListener('scroll', () => R.classList.toggle('scrolled', window.scrollY > 8), { passive: true });

    // iOS draws the keyboard over the page and shrinks only visualViewport: fixed elements, dvh and safe areas do not move.
    // --kb is how much of the bottom of the layout viewport is covered, --vvt how far iOS has panned the screen down inside it.
    const vv = window.visualViewport, probe = UI.el('vv-probe'), page = UI.el('page');
    const kbd = { on: false, size: 0 }; let timers = [], focusAt = 0, touchAt = 0;
    UI.measureKeyboard = () => {
      if (!vv || vv.scale > 1.05) return;
      const size = probe.offsetHeight - vv.height; // not clientHeight (59px short in the installed app) or innerHeight (shrinks once the view is past the end of a page)
      // iOS can leave visualViewport 24-68px short after the keyboard closes, or a whole phantom keyboard short after an app switch, so also require a focused field
      const on = UI.typing() && size > 120; const moved = on !== kbd.on || (on && Math.abs(size - kbd.size) > 1); const y0 = moved && d.open ? d.getBoundingClientRect().top : 0;
      kbd.on = on; kbd.size = size; R.classList.toggle('kb', on);
      R.style.setProperty('--kb', `${on ? Math.max(0, Math.round(size - vv.offsetTop)) : 0}px`); R.style.setProperty('--vvt', `${Math.max(0, Math.round(vv.offsetTop))}px`);
      if (!moved || !on) return;
      reveal(); if (!d.open) return;
      const dy = y0 - d.getBoundingClientRect().top; // a short sheet has just grown by the keyboard: slide it there instead of jumping (CSS does the way back)
      if (Math.abs(dy) > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 250, easing: 'cubic-bezier(.2, .8, .2, 1)', composite: 'add' });
    };
    // keeps the field being typed in above the keyboard by scrolling its own sheet or page; scrollIntoView would move what is behind it too
    const reveal = () => {
      const a = document.activeElement, s = kbd.on && a.closest('.sheet-scroll, .sheet .body, .page'); if (!s || a.closest('.search')) return;
      const top = probe.getBoundingClientRect().top + vv.offsetTop; // client coordinates start at the visual viewport in WebKit, at the layout viewport elsewhere
      const b = s.getBoundingClientRect(), f = (a.closest('.field') || a).getBoundingClientRect(); const lo = Math.max(b.top, top + 72), hi = Math.min(b.bottom, top + vv.height) - 14;
      if (f.bottom > hi) s.scrollTop += Math.min(f.bottom - hi, f.top - lo); else if (f.top < lo) s.scrollTop += f.top - lo;
    };
    // iOS reports the keyboard opening at once but closing only when its animation ends, so focus changes are checked too. Never inside the blur itself: the tap that caused it still has to land its click where the button was.
    const settle = () => { timers.forEach(clearTimeout); timers = [60, 320, 650].map((ms) => setTimeout(() => { UI.measureKeyboard(); if (touchAt < focusAt) reveal(); }, ms)); };
    if (vv) { vv.addEventListener('resize', UI.measureKeyboard); vv.addEventListener('scroll', UI.measureKeyboard); }
    document.addEventListener('focusin', () => { focusAt = performance.now(); settle(); }); document.addEventListener('focusout', settle); document.addEventListener('visibilitychange', settle);
    [d, page].forEach((box) => {
      // iOS scrolls the page to centre whatever field gets focus, even one in a dialog. Taking the focus ourselves with preventScroll stops that.
      if (UI.isIOS) box.addEventListener('blur', (e) => {
        const to = e.relatedTarget;
        if (to) { if (box.contains(to) && UI.typing(to)) { to.focus({ preventScroll: true }); if (to.value && to.selectionStart === 0 && to.selectionEnd === 0) to.setSelectionRange(to.value.length, to.value.length); } }
        else setTimeout(() => { if (box.open && document.activeElement === document.body) UI.q('[tabindex="-1"]', box).focus({ preventScroll: true }); }, 0); // so the next tap has something to blur
      }, true);
      // with the keyboard up iOS pans the page for any drag the dialog cannot use, overflow hidden or not
      box.addEventListener('touchmove', (e) => { const s = e.target.closest('.rail, .sheet-scroll, .sheet .body, .page'); if (kbd.on && e.touches.length === 1 && e.cancelable && e.target !== document.activeElement && (!s || (s.matches('.rail') ? s.scrollWidth <= s.clientWidth : s.scrollHeight <= s.clientHeight))) e.preventDefault(); }, { passive: false });
    });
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
  let wake = null, wakeWanted = false, wakeBusy = false;
  const acquireWake = async () => {
    if (!wakeWanted || wake || wakeBusy || document.hidden || !('wakeLock' in navigator)) return;
    wakeBusy = true;
    try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); if (!wakeWanted) { wake.release(); wake = null; } } catch (e) { /* denied or low battery */ }
    wakeBusy = false;
  };
  UI.keepAwake = (on) => { wakeWanted = !!on; if (on) acquireWake(); else if (wake) { wake.release().catch(() => {}); wake = null; } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) acquireWake(); });

  // ---------- countdown (rest, holds) ----------
  // Survives a reload: the end time is kept in localStorage. Screens draw it themselves through T.sub(fn), called with { active, left, total, label } every tick.
  const T = (UI.timer = { end: 0, total: 0, label: '', iv: null, active: false, subs: new Set(), onEnd: null });
  const keep = (v) => { try { if (v) localStorage.setItem('rest', JSON.stringify(v)); else localStorage.removeItem('rest'); } catch (e) { /* storage blocked */ } };
  T.left = () => (T.active ? Math.max(0, Math.ceil((T.end - Date.now()) / 1000)) : 0);
  T.sub = (fn) => { T.subs.add(fn); fn(T.state()); return () => T.subs.delete(fn); };
  T.state = () => ({ active: T.active, left: T.left(), total: T.total, label: T.label });
  const tell = () => { const s = T.state(); T.subs.forEach((fn) => { try { fn(s); } catch (e) { console.error(e); } }); };
  // o: { doneMsg ('' = no message), onEnd(secondsElapsed, completed) }
  T.start = (sec, label, o) => {
    if (T.active) T.stop(); const p = o || {}; Object.assign(T, { total: sec, end: Date.now() + sec * 1000, label: label || 'Rest', doneMsg: p.doneMsg == null ? null : p.doneMsg, onEnd: p.onEnd || null, active: true });
    keep({ end: T.end, total: T.total, label: T.label, doneMsg: T.doneMsg }); clearInterval(T.iv); T.iv = setInterval(T.tick, 250); T.tick();
  };
  T.tick = () => { if (T.active && Date.now() >= T.end) T.finish(); else tell(); };
  T.adjust = (d) => { if (!T.active) return; T.end = Math.max(Date.now(), T.end + d * 1000); T.total = Math.max(1, T.total + d); keep({ end: T.end, total: T.total, label: T.label, doneMsg: T.doneMsg }); T.tick(); };
  const close = (completed) => { const spent = Math.round(Math.min(T.total, Math.max(0, T.total - (T.end - Date.now()) / 1000))); const f = T.onEnd; clearInterval(T.iv); T.iv = null; T.active = false; T.onEnd = null; keep(null); tell(); if (f) f(spent, completed); };
  T.stop = () => { if (T.active) close(false); };
  T.finish = () => {
    const late = (Date.now() - T.end) / 1000; const msg = T.doneMsg == null ? 'Rest over, next set' : T.doneMsg; close(true);
    if (late > 20) { UI.toast(`${T.label.split(' · ')[0]} ended ${late < 90 ? Math.round(late) + ' s' : Math.round(late / 60) + ' min'} ago`); return; } // iOS froze the page meanwhile
    T.beep(); UI.haptic(true); if (msg) UI.toast(msg);
  };
  T.restore = () => { let v = null; try { v = JSON.parse(localStorage.getItem('rest') || 'null'); } catch (e) { /* ignore */ } if (!v || !v.end || v.label === 'Get ready' || Date.now() - v.end > 36e5) { keep(null); return; } Object.assign(T, v, { active: true, onEnd: null }); clearInterval(T.iv); T.iv = setInterval(T.tick, 250); T.tick(); };
  T.beep = () => {
    try {
      const ctx = T.ctx || (T.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const t0 = ctx.currentTime;
      [0, 0.18, 0.36].forEach((dt) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(0.3, t0 + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.15); o.connect(g).connect(ctx.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.16); });
    } catch (e) { /* audio blocked */ }
  };
  T.unlock = () => { try { const ctx = T.ctx || (T.ctx = new (window.AudioContext || window.webkitAudioContext)()); if (ctx.state !== 'running') ctx.resume(); } catch (e) { /* ignore */ } };
  // ---------- plates ----------
  // short text for under a weight: "45 + 5 a side", "empty bar", and "25 a side, 5 lb short" when his plates cannot make it
  UI.plateShort = (p) => (!p ? '' : p.belowBar ? `below the ${p.bar} ${p.units} bar` : (!p.perSide.length ? 'empty bar' : p.perSide.length > 3 ? `${+p.perSide.reduce((a, x) => a + x, 0).toFixed(2)} a side` : `${p.perSide.join(' + ')} a side`) + (p.short > 0.01 ? `, ${+(p.short * 2).toFixed(2)} ${p.units} short` : ''));

  // ---------- misc ----------
  UI.fmtDate = (ymd, opts) => { try { return Engine.parse(ymd).toLocaleDateString(undefined, opts || { weekday: 'short', month: 'short', day: 'numeric' }); } catch (e) { return ymd; } };
  UI.fmtDur = (min) => (min == null ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}`);
  // number as typed on any keypad ("116,4" too); null when it is not one
  UI.num = (v) => { const t = String(v == null ? '' : v).trim().replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : null; };
  UI.clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  UI.ago = (ymd) => { const d = Engine.daysBetween(ymd, Engine.today()); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`; };
  const MUSCLE = { 'front-delts': 'Front delts', 'side-delts': 'Side delts', 'rear-delts': 'Rear delts', 'upper-back': 'Upper back', 'lower-back': 'Lower back', 'hip-adductors': 'Inner thighs', 'hip-abductors': 'Outer hips', 'full-body': 'Full body', quads: 'Quads', core: 'Abs' };
  UI.muscle = (m) => MUSCLE[m] || m.charAt(0).toUpperCase() + m.slice(1);
  UI.muscles = (list) => (list || []).map((m, i) => (i ? UI.muscle(m).toLowerCase() : UI.muscle(m))).join(', ');
  UI.equip = (ex) => ({ barbell: ex.fixedBar ? 'Fixed or EZ bar' : 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine', cable: 'Cable', bodyweight: 'Body weight', cardio: 'Cardio' }[ex.equipment] || ex.equipment);
  // reference photos of the start and end position, where the library has them
  UI.photos = (ex) => (ex && ex.img ? `<div class="photos"><img src="img/ex/${ex.img}/0.jpg" alt="${UI.h(ex.name)}, start" loading="lazy"><img src="img/ex/${ex.img}/1.jpg" alt="${UI.h(ex.name)}, end" loading="lazy"></div>` : '');
  UI.download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000); };
})();
