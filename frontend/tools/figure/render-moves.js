/* Contact sheet of 3D movements, to look at them while editing: node tools/figure/render-moves.js <id> [id ...] [--wrong] [--t 0,0.5,1] [--az 50,140] [--out moves.jpg]
   One row per movement and camera angle, one column per moment (0 to 1 of the way from start to end position). Needs Playwright, like build-figures.js. */
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright'); const PUB = path.join(__dirname, '../../public');
const args = process.argv.slice(2), opt = {}; const ids = []; while (args.length) { const a = args.shift(); if (a === '--wrong') opt.wrong = true; else if (a.startsWith('--')) opt[a.slice(2)] = args.shift(); else ids.push(a); }
const nums = (v, d) => (v ? v.split(',').map(Number) : d); const TYPES = { '.js': 'text/javascript' };
const server = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><body></body>'); } const f = path.join(PUB, p); if (!f.startsWith(PUB) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise((ok) => server.listen(0, ok)); const browser = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }); const page = await browser.newPage(); page.on('pageerror', (e) => console.error('page:', e.message)); await page.goto(`http://localhost:${server.address().port}/`);
  global.window = {}; require(path.join(PUB, 'js/data/exercises.js')); const lib = Object.fromEntries(global.window.EXERCISES.filter((e) => ids.includes(e.id)).map((e) => [e.id, { primary: e.primary, secondary: e.secondary }]));
  const url = await page.evaluate(async ({ ids, lib, ts, azs, wrong }) => {
    const { Stage } = await import('/js/figure/stage.js'); const { MOVES } = await import('/js/figure/moves.js'); const st = new Stage({ keep: true }); await st.ready; const W = 360; st.resize(W * 2, W * 2, 1); const rows = ids.flatMap((id) => (azs || [null]).map((az) => [id, az]));
    const out = document.createElement('canvas'); out.width = W * ts.length; out.height = W * rows.length; const g = out.getContext('2d'); g.fillStyle = '#1b1e25'; g.fillRect(0, 0, out.width, out.height);
    rows.forEach(([id, az], r) => { const mv = MOVES[id]; if (!mv) return; st.show(mv, lib[id] || {}); if (wrong) st.mistake(true); if (az != null) st.az = az; st.fitCamera(); const m = st.motion, n = m.keys.length;
      ts.forEach((t, c) => { const at = m.at; if (!m.loop) m.at = () => { const u = t * (n - 1), i = Math.max(0, Math.min(n - 2, Math.floor(u))); return { pose: n > 1 ? m.blend(i, u - i) : m.keys[0], u: t }; }; else m.at = () => at.call(m, t * m.length); st.render(t); m.at = at; g.drawImage(st.canvas, c * W, r * W, W, W); g.fillStyle = '#9aa3b2'; g.font = '12px sans-serif'; g.fillText(`${id} ${t} az ${st.az}`, c * W + 8, r * W + 16); }); });
    return out.toDataURL('image/jpeg', 0.9);
  }, { ids, lib, ts: nums(opt.t, [0, 0.5, 1]), azs: nums(opt.az, null), wrong: !!opt.wrong });
  const file = opt.out || 'moves.jpg'; fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', file); await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
