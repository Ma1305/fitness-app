/* Small hand-drawn charts: a line over time, weekly bars, and a sparkline for lists.
   Charts.line and Charts.bars return html that already has its height; Charts.mount(root) then draws them at their real width. Colours come from css (progress.css), so a theme change needs no redraw. */
(function () {
  const C = (window.Charts = {}); const h = UI.h, r1 = (v) => Math.round(v * 10) / 10;
  const plots = new Map(); let seq = 0; // number in data-ch -> { kind, o: options, i: selected point, xs: x of every point }
  const DOTS = 16; // from this many pixels between points on, every point gets its own dot
  const textW = (t) => String(t).length * 6.4; // 11px bold system font, close enough to keep labels apart

  // ---------- html ----------
  const readout = (p, title) => (!p ? '' : title ? `<span class="ch-title">${h(title)}</span><span class="cap">${h(p.small || '')}</span>` : `<b class="num">${h(p.big)}${p.unit ? ` <small>${h(p.unit)}</small>` : ''}</b><span class="cap">${h(p.small || '')}</span>`);
  const put = (kind, o) => {
    const id = ++seq, pts = o.points; const i = o.at != null ? o.at : pts.length - 1; plots.set(id, { kind, o, i, xs: [] });
    return `<figure class="ch ${o.cls || ''} ${o.anim ? 'ch-in' : ''}" data-ch="${id}"><figcaption class="ch-read ${o.title ? 'titled' : ''}" aria-live="polite">${readout(pts[i], o.title)}</figcaption><div class="ch-plot" style="height:${o.h}px" role="img" aria-label="${h(o.label || 'Chart')}"></div></figure>`;
  };
  // points: [{ x: 'YYYY-MM-DD', y, y2, big, unit, small, mark }], oldest first; null leaves a gap. y is the main line, y2 a quiet second one, mark = record.
  // o: { label, h, tick: (v) => text, dots: 'y2' puts the dots on the second line, title: a quiet heading in place of the big number, anim }
  C.line = (o) => put('line', Object.assign({ h: 190, tick: (v) => String(+v.toFixed(1)) }, o));
  // points: [{ label, y, big, unit, small }]; o: { label, h, target: { v, text }, tone: 'heat' | 'sport', caps: (y) => text above a bar, title, anim }
  C.bars = (o) => put('bars', Object.assign({ h: 150, tone: 'heat', caps: (y) => String(+y.toFixed(1)) }, o));
  // values oldest first; good = the last dot is green
  C.spark = (values, o) => {
    const p = Object.assign({ w: 72, h: 28 }, o); const v = values.filter((x) => x != null && Number.isFinite(x)); if (!v.length) return ''; const lo = Math.min(...v), hi = Math.max(...v);
    const pts = v.map((y, i) => [v.length > 1 ? 5 + (i / (v.length - 1)) * (p.w - 10) : p.w - 5, hi - lo < 1e-9 ? p.h / 2 : p.h - 5 - ((y - lo) / (hi - lo)) * (p.h - 10)]); const [x, y] = pts[pts.length - 1];
    return `<svg class="ch-spark ${p.good ? 'good' : ''}" style="width:${p.w}px;height:${p.h}px" viewBox="0 0 ${p.w} ${p.h}" aria-hidden="true">${pts.length > 1 ? `<path pathLength="1" d="${curve(pts)}"/>` : ''}<circle cx="${r1(x)}" cy="${r1(y)}" r="3.5"/></svg>`;
  };

  // ---------- geometry ----------
  // smooth line through every point that never swings above or below them (monotone cubic)
  const curve = (p) => {
    const n = p.length; if (n < 2) return n ? `M${r1(p[0][0])} ${r1(p[0][1])}h.01` : ''; const d = [], m = [], t = [];
    for (let i = 0; i < n - 1; i++) { d[i] = Math.max(1e-3, p[i + 1][0] - p[i][0]); m[i] = (p[i + 1][1] - p[i][1]) / d[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2]; for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (d[i - 1] + d[i])) / ((2 * d[i] + d[i - 1]) / m[i - 1] + (d[i] + 2 * d[i - 1]) / m[i]);
    let s = `M${r1(p[0][0])} ${r1(p[0][1])}`; for (let i = 0; i < n - 1; i++) s += `C${r1(p[i][0] + d[i] / 3)} ${r1(p[i][1] + (t[i] * d[i]) / 3)} ${r1(p[i + 1][0] - d[i] / 3)} ${r1(p[i + 1][1] - (t[i + 1] * d[i]) / 3)} ${r1(p[i + 1][0])} ${r1(p[i + 1][1])}`;
    return s;
  };
  const runs = (pts) => { const out = [[]]; pts.forEach((p) => { if (p) out[out.length - 1].push(p); else if (out[out.length - 1].length) out.push([]); }); return out.filter((r) => r.length); };
  const step = (range, count) => { const raw = range / count, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw * 0.999); };
  // round numbers around the values; the range is never under 8% of the value, so one pound does not look like a cliff
  const scale = (vals) => {
    let lo = Math.min(...vals), hi = Math.max(...vals); const least = Math.max(Math.abs(hi) * 0.08, 1); if (hi - lo < least) { const mid = (hi + lo) / 2; lo = mid - least / 2; hi = mid + least / 2; }
    const s = step(hi - lo, 3); const floor = Math.min(...vals) >= 0 ? 0 : -Infinity; lo = Math.max(floor, Math.floor(lo / s + 1e-6) * s); hi = Math.ceil(hi / s - 1e-6) * s; const ticks = []; for (let v = lo; v < hi + s / 2; v += s) ticks.push(+v.toFixed(6));
    return { lo, hi, ticks: ticks.length > 4 ? ticks.filter((_, i) => i % 2 === (ticks.length - 1) % 2) : ticks };
  };
  const day = (ymd, span) => UI.fmtDate(ymd, span > 330 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' });

  const drawLine = (c, W) => {
    const { o } = c, H = o.h, pts = o.points, vals = pts.flatMap((p) => [p.y, p.y2]).filter((v) => v != null); if (!vals.length) return '';
    const { lo, hi, ticks } = scale(vals), names = ticks.map(o.tick); const x0 = 8, x1 = W - Math.max(...names.map(textW)) - 14, y0 = 10, y1 = H - 26; const Y = (v) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0);
    const time = pts.map((p) => +Engine.parse(p.x)), t0 = time[0], t1 = time[time.length - 1], span = (t1 - t0) / 864e5;
    c.xs = pts.map((_, i) => (pts.length < 2 ? (x0 + x1) / 2 : span ? x0 + ((time[i] - t0) / (t1 - t0)) * (x1 - x0) : x0 + (i / (pts.length - 1)) * (x1 - x0))); c.Y = Y;
    const at = (k) => pts.map((p, i) => (p[k] == null ? null : [c.xs[i], Y(p[k])])); const main = runs(at('y')), second = runs(at('y2'));
    const grid = ticks.map((v, i) => `<line class="ch-grid" x1="0" x2="${r1(x1 + 6)}" y1="${r1(Y(v))}" y2="${r1(Y(v))}"/><text class="ch-t" x="${W}" y="${r1(Y(v) + 4)}" text-anchor="end">${h(names[i])}</text>`).join('');
    let labels = ''; if (!span) labels = `<text class="ch-t" x="${r1((x0 + x1) / 2)}" y="${H - 6}" text-anchor="middle">${h(day(pts[0].x, 0))}</text>`;
    else { // as many dates as fit, always with the last one
      const fit = Math.floor((x1 - x0 + 14) / (textW(day(pts[0].x, span)) + 18)), n = fit < 2 ? 1 : Math.min(4, fit, Math.floor(span) + 1);
      for (let i = 0; i < n; i++) { const end = i === n - 1, k = end ? 1 : i / (n - 1); labels += `<text class="ch-t" x="${r1(end ? x1 + 6 : i ? x0 + k * (x1 - x0) : 0)}" y="${H - 6}" text-anchor="${end ? 'end' : i ? 'middle' : 'start'}">${h(day(Engine.addDays(pts[0].x, Math.round(span * k)), span))}</text>`; }
    }
    const every = pts.length < 2 || (x1 - x0) / (pts.length - 1) >= DOTS, k = o.dots || 'y'; const dots = pts.map((p, i) => (p[k] == null || (!every && !p.mark && !(k === 'y2')) ? '' : `<circle class="ch-dot ${p.mark ? 'mark' : ''} ${every ? '' : 'tiny'}" cx="${r1(c.xs[i])}" cy="${r1(Y(p[k]))}" r="${p.mark ? 4.5 : every ? 3.5 : 1.8}"/>`)).join('');
    const area = main.filter((r) => r.length > 1).map((r) => `<path class="ch-area" d="${curve(r)}L${r1(r[r.length - 1][0])} ${y1}L${r1(r[0][0])} ${y1}Z"/>`).join('');
    return `${grid}${labels}${area}${second.map((r) => `<path class="ch-2" d="${curve(r)}"/>`).join('')}${main.map((r) => `<path class="ch-1" pathLength="1" d="${curve(r)}"/>`).join('')}<line class="ch-at" y1="${y0 - 6}" y2="${y1}"/>${dots}<circle class="ch-on two" r="5"/><circle class="ch-on" r="6"/>`;
  };
  const drawBars = (c, W) => {
    const { o } = c, H = o.h, pts = o.points, n = pts.length, vals = pts.map((p) => p.y || 0); const t = o.target; const right = t ? textW(t.text) + 8 : 0, x1 = W - right, band = x1 / n, bw = Math.min(28, band * 0.62), y0 = 20, y1 = H - 24;
    const top = Math.max(...vals, t ? t.v * 1.12 : 0) || 1; const Y = (v) => y1 - (v / top) * (y1 - y0); c.xs = pts.map((_, i) => band * (i + 0.5)); const caps = band >= 26, every = Math.max(1, Math.ceil((Math.max(...pts.map((p) => textW(p.label))) + 6) / band));
    const col = pts.map((p, i) => { const v = vals[i], y = v ? Math.min(Y(v), y1 - 3) : y1 - 2; return { x: c.xs[i] - bw / 2, y, r: v ? Math.min(5, (y1 - y) / 2, bw / 2) : 1 }; });
    const bars = col.map(({ x, y, r }, i) => `<g class="ch-bar ${vals[i] ? '' : 'none'}" style="--n:${i}"><path d="M${r1(x)} ${y1}V${r1(y + r)}Q${r1(x)} ${r1(y)} ${r1(x + r)} ${r1(y)}H${r1(x + bw - r)}Q${r1(x + bw)} ${r1(y)} ${r1(x + bw)} ${r1(y + r)}V${y1}Z"/></g>`).join('');
    const line = t ? Y(t.v) : -99, capY = (y) => (y - 17 < line && y - 3 > line ? line - 5 : y - 6); // a value never sits on the goal line
    const names = pts.map((p, i) => { const w = textW(p.label) / 2; return `<g class="ch-lab" style="--n:${i}">${caps && vals[i] ? `<text class="ch-t cap" x="${r1(c.xs[i])}" y="${r1(capY(col[i].y))}" text-anchor="middle">${h(o.caps(vals[i]))}</text>` : ''}${(n - 1 - i) % every ? '' : `<text class="ch-t" x="${r1(Math.max(w, Math.min(W - w, c.xs[i])))}" y="${H - 6}" text-anchor="middle">${h(p.label)}</text>`}</g>`; }).join('');
    return `<line class="ch-grid" x1="0" x2="${r1(x1)}" y1="${y1}" y2="${y1}"/>${bars}${t ? `<line class="ch-goal" x1="0" x2="${r1(x1)}" y1="${r1(Y(t.v))}" y2="${r1(Y(t.v))}"/><text class="ch-t" x="${W}" y="${r1(Y(t.v) + 4)}" text-anchor="end">${h(t.text)}</text>` : ''}${names}`;
  };

  // ---------- on the page ----------
  const of = (plot) => plots.get(+plot.parentNode.dataset.ch);
  const draw = (plot) => {
    const c = of(plot), W = Math.round(plot.clientWidth); if (!c || !W || !c.o.points.length) return; c.W = W;
    plot.innerHTML = `<svg class="ch-${c.kind} ${c.o.tone || ''}" viewBox="0 0 ${W} ${c.o.h}" aria-hidden="true">${(c.kind === 'line' ? drawLine : drawBars)(c, W)}</svg>`; mark(plot, c);
  };
  const mark = (plot, c) => {
    const p = c.o.points[c.i]; if (!p) return; if (c.kind === 'bars') { ['.ch-bar', '.ch-lab'].forEach((k) => UI.qa(k, plot).forEach((g, i) => g.classList.toggle('on', i === c.i))); return; }
    const line = UI.q('.ch-at', plot), x = r1(c.xs[c.i]); if (!line) return; line.setAttribute('x1', x); line.setAttribute('x2', x);
    [['.ch-on:not(.two)', p.y], ['.ch-on.two', p.y2]].forEach(([sel, v]) => { const el = UI.q(sel, plot); el.style.display = v == null ? 'none' : ''; if (v != null) { el.setAttribute('cx', x); el.setAttribute('cy', r1(c.Y(v))); } }); plot.firstChild.classList.toggle('gold', !!p.mark);
  };
  const seen = 'ResizeObserver' in window ? new ResizeObserver((es) => es.forEach(({ target }) => { const c = target.isConnected && of(target); if (!c) { seen.unobserve(target); return; } if (Math.round(target.clientWidth) !== c.W) { target.parentNode.classList.remove('ch-in'); draw(target); } })) : null;
  C.mount = (root) => {
    for (const id of plots.keys()) if (!UI.q(`[data-ch="${id}"]`)) plots.delete(id); // charts of screens that are gone
    UI.qa('.ch-plot', root).forEach((plot) => { draw(plot); if (seen) seen.observe(plot); });
  };

  // ---------- finger scrubber ----------
  // The value shows in the big line above the chart, where the finger never covers it. Sideways movement scrubs, a tap picks one point, up and down still scrolls the page (touch-action: pan-y).
  let drag = null; const nearest = (c, x) => c.xs.reduce((best, v, i) => (Math.abs(v - x) <= Math.abs(c.xs[best] - x) ? i : best), 0);
  const pick = (x) => { const { plot, c } = drag; const i = nearest(c, x - plot.getBoundingClientRect().left); if (i === c.i) return; c.i = i; mark(plot, c); UI.q('.ch-read', plot.parentNode).innerHTML = readout(c.o.points[i], c.o.title); UI.haptic(); };
  const drop = () => { if (!drag) return; clearTimeout(drag.hold); drag = null; };
  const begin = (x) => { if (!drag) return; drag.on = true; clearTimeout(drag.hold); pick(x); };
  document.addEventListener('pointerdown', (e) => {
    drop(); const plot = e.isPrimary && e.target.closest && e.target.closest('.ch-plot'), c = plot && of(plot); if (!c || c.o.points.length < 2) return;
    if (e.clientX < 26 && plot.closest('#page')) return; // the left edge of a page belongs to swiping back
    drag = { plot, c, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, hold: setTimeout(() => begin(drag && drag.x), 160) };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return; if (drag.on) { pick(e.clientX); return; } const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y); if (dy > 10 && dy > dx) drop(); else if (dx > 6) begin(e.clientX);
  });
  document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
  // a tap counts as a click, not at pointerup: the app swallows the click of a second tap that lands here because a sheet just closed
  document.addEventListener('click', (e) => { const plot = e.target.closest && e.target.closest('.ch-plot'), c = plot && of(plot); if (!c || c.o.points.length < 2) return; drag = { plot, c }; pick(e.clientX); drag = null; });
})();
