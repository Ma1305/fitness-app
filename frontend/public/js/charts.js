/* Chart.js wrappers using the app's tokens. One y-axis per chart, thin marks, tooltips on. */
(function () {
  const C = (window.Charts = { _inst: {} });
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  C.theme = () => ({ ink: css('--ink'), ink2: css('--ink-2'), ink3: css('--ink-3'), line: css('--line'), s1: css('--s1'), s2: css('--s2'), s3: css('--s3'), good: css('--good'), goodSoft: css('--good-soft'), font: css('--font-body') });
  C.destroy = (id) => { if (C._inst[id]) { C._inst[id].destroy(); delete C._inst[id]; } };
  C.destroyAll = () => Object.keys(C._inst).forEach(C.destroy);
  const base = (t) => ({ responsive: true, maintainAspectRatio: false, animation: { duration: 250 }, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { backgroundColor: t.ink, titleColor: css('--bg'), bodyColor: css('--bg'), padding: 10, cornerRadius: 8, displayColors: true } }, scales: { x: { grid: { display: false }, ticks: { color: t.ink3, maxRotation: 0, autoSkip: true, maxTicksLimit: 6, font: { family: t.font, size: 11 } }, border: { color: t.line } }, y: { grid: { color: t.line }, ticks: { color: t.ink3, font: { family: t.font, size: 11 }, maxTicksLimit: 6 }, border: { display: false } } } });
  C.line = (id, labels, series, opts) => {
    C.destroy(id); const el = document.getElementById(id); if (!el) return; const t = C.theme();
    const colors = [t.s1, t.s2, t.s3];
    const o = base(t); if (opts && opts.yTitle) o.scales.y.title = { display: true, text: opts.yTitle, color: t.ink3, font: { size: 11 } };
    if (opts && opts.beginAtZero) o.scales.y.beginAtZero = true;
    if (opts && opts.suggestedMin != null) o.scales.y.suggestedMin = opts.suggestedMin;
    C._inst[id] = new Chart(el, { type: 'line', data: { labels, datasets: series.map((s, i) => ({ label: s.label, data: s.data, borderColor: colors[i % 3], backgroundColor: colors[i % 3], borderWidth: 2, pointRadius: labels.length > 40 ? 0 : 3, pointHoverRadius: 5, tension: 0.2, spanGaps: true, fill: false, borderDash: s.dash || [] })) }, options: o });
  };
  C.bar = (id, labels, series, opts) => {
    C.destroy(id); const el = document.getElementById(id); if (!el) return; const t = C.theme();
    const colors = [t.s1, t.s2, t.s3];
    const o = base(t); o.scales.y.beginAtZero = true; if (opts && opts.yTitle) o.scales.y.title = { display: true, text: opts.yTitle, color: t.ink3, font: { size: 11 } };
    const target = opts && opts.targetLine;
    const plugins = target ? [{ id: 'target', afterDatasetsDraw(ch) { const y = ch.scales.y.getPixelForValue(target); const { left, right } = ch.chartArea; const ctx = ch.ctx; ctx.save(); ctx.strokeStyle = t.ink3; ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); ctx.fillStyle = t.ink3; ctx.font = `11px ${t.font}`; ctx.fillText((opts.targetLabel || 'target'), left + 4, y - 4); ctx.restore(); } }] : [];
    C._inst[id] = new Chart(el, { type: 'bar', data: { labels, datasets: series.map((s, i) => ({ label: s.label, data: s.data, backgroundColor: s.colors || colors[i % 3], borderRadius: 4, borderSkipped: 'bottom', maxBarThickness: 28, categoryPercentage: 0.7, barPercentage: 0.9 })) }, options: o, plugins });
  };
})();
