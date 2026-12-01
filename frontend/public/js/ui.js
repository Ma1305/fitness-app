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
  }[name] || '');

  // ---------- toast ----------
  let toastT = null;
  UI.toast = (msg, cls) => { const t = UI.el('toast'); t.textContent = msg; t.className = 'toast show' + (cls ? ' ' + cls : ''); clearTimeout(toastT); toastT = setTimeout(() => (t.className = 'toast'), cls === 'pr' ? 3200 : 2200); };

  // ---------- sheet ----------
  UI.sheet = (html, onClose) => { UI.el('sheet-body').innerHTML = html; UI.el('sheet-root').classList.add('show'); UI.el('sheet').scrollTop = 0; UI._onClose = onClose || null; document.body.style.overflow = 'hidden'; };
  UI.closeSheet = () => { UI.el('sheet-root').classList.remove('show'); UI.el('sheet-body').innerHTML = ''; document.body.style.overflow = ''; if (UI._onClose) { const f = UI._onClose; UI._onClose = null; f(); } };
  UI.confirm = (title, body, okLabel, danger) => new Promise((res) => {
    UI.sheet(`<h2>${UI.h(title)}</h2><p class="muted">${body || ''}</p><div class="grid2"><button class="btn ghost" data-action="sheet-cancel">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-action="sheet-ok">${UI.h(okLabel || 'OK')}</button></div>`, () => res(false));
    UI._sheetResolve = (v) => { UI._onClose = null; UI.closeSheet(); res(v); };
  });
  document.addEventListener('DOMContentLoaded', () => {
    UI.el('sheet-backdrop').addEventListener('click', UI.closeSheet);
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]'); if (!a) return;
      const act = a.dataset.action;
      if (act === 'sheet-cancel') return UI._sheetResolve ? UI._sheetResolve(false) : UI.closeSheet();
      if (act === 'sheet-ok') return UI._sheetResolve ? UI._sheetResolve(true) : UI.closeSheet();
      if (act === 'sheet-close') return UI.closeSheet();
      if (window.App && App.actions[act]) { e.preventDefault(); App.actions[act](a, e); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && UI.el('sheet-root').classList.contains('show')) UI.closeSheet(); });
  });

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
  T.finish = () => { T.stop(); T.beep(); try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ } if (document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(T.doneMsg || 'Rest over', { body: T.doneMsg ? '' : 'Next set.', silent: false }); } catch (e) { /* ignore */ } } UI.toast(T.doneMsg || 'Rest over — next set'); };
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
