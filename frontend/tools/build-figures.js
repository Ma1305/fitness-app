/* Renders the still pictures of the 3D figure into public/img/fig: one per exercise for lists (192 px) and one for large tiles (big/, 384 px), the body from the front and the back, and a mask per muscle.
   Usage: node tools/build-figures.js [body] [thumbs] [exercise-id ...]   (needs Playwright; set NODE_PATH if it is installed globally)
   Raise V in public/js/fig.js after changing pictures that are already live. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const PUB = path.join(__dirname, '../public'), OUT = path.join(PUB, 'img/fig');
const args = process.argv.slice(2); const parts = args.filter((a) => ['body', 'thumbs'].includes(a)), ids = args.filter((a) => !parts.includes(a)); const want = (p) => (parts.length || ids.length ? parts.includes(p) || (p === 'thumbs' && ids.length > 0) : true);
// moment of the repetition that shows the exercise best, as a part of the way there (of the whole cycle for looping movements), where the movement does not say so itself with `thumb`; others use 0.62 and 0.12
const POSE = { 'sit-up': 0.3, 'hanging-knee-raise': 0.36, 'hanging-leg-raise': 0.36, 'box-jump': 0.3, burpee: 0.3, 'push-press': 0.3, 'barbell-lunge': 0.3, 'lateral-lunge': 0.3, 'power-clean': 0.39 };
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.bin': 'application/octet-stream' };
const server = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><body></body>'); return; } const f = path.join(PUB, p); if (!f.startsWith(PUB) || !fs.existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
const save = (name, dataUrl) => { fs.mkdirSync(path.join(OUT, 'big'), { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.webp'), Buffer.from(dataUrl.split(',')[1], 'base64')); };

(async () => {
  await new Promise((ok) => server.listen(0, ok)); const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ channel: process.env.CHANNEL || undefined, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }); const page = await browser.newPage(); page.on('pageerror', (e) => console.error('page:', e.message));
  await page.goto(base);
  await page.evaluate(async () => {
    const { Stage } = await import('/js/figure/stage.js'); window.MOVES = (await import('/js/figure/moves.js')).MOVES; const st = (window.st = new Stage({ keep: true })); st.noGuides = true; await st.ready; st.floorGlow.visible = false;
    window.shot = (w, h, over) => { const k = over || 3; st.resize(w * k, h * k, 1); st.render(window.at || 0); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(st.canvas, 0, 0, w, h); return c; };
  });

  if (want('body')) {
    // one fixed camera for both sides, so a mask lines up with its picture
    const src = fs.readFileSync(path.join(PUB, 'js/fig.js'), 'utf8'); const list = (n) => JSON.parse(new RegExp(`${n} = (\\[[^\\]]*\\])`).exec(src)[1].replace(/'/g, '"'));
    const out = await page.evaluate(({ FRONT, BACK }) => {
      const W = 300, H = 640, MW = 150, MH = 320, COLS = 10; const st = window.st; st.floorMesh.visible = false; st.renderer.toneMappingExposure = 1.32; st.man.children[1].material.color.set(0x3a3f48);
      st.show({ view: [0, 3], base: { hips: [0, 0.957, 0], legs: { foot: [0.135, 0, 0], yaw: 14 }, arms: { dir: [0.30, -1, 0.0], bend: 12, thumb: [0.35, 0, 1] } }, keys: [{}] }, {}); st.camera.fov = 9; st.pts = [[-0.37, 0, 0], [0.37, 0, 0], [0, 1.80, 0], [0, -0.03, 0.1]];
      const side = (az) => { st.az = az; st.camera.fov = 9; };
      const both = document.createElement('canvas'); both.width = W * 2; both.height = H; const g = both.getContext('2d');
      st.paint({}); side(0); g.drawImage(shot(W, H), 0, 0); side(180); g.drawImage(shot(W, H), W, 0); const body = both.toDataURL('image/webp', 0.86);
      for (const m of st.man.children) { const old = m.material.onBeforeCompile; m.material.onBeforeCompile = (sh) => { old(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor = vec4(vec3(gl / 0.94), 1.);'); }; const key = m.material.customProgramCacheKey(); m.material.customProgramCacheKey = () => 'mask-' + key; m.material.needsUpdate = true; }
      const all = FRONT.map((m) => [0, m]).concat(BACK.map((m) => [180, m])); const c = document.createElement('canvas'); c.width = MW * COLS; c.height = MH * Math.ceil(all.length / COLS); const q = c.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, c.width, c.height);
      all.forEach(([az, m], i) => { side(az); st.paint({ [m]: [1, 1, 1, 1] }); q.drawImage(shot(MW, MH, 4), (i % COLS) * MW, Math.floor(i / COLS) * MH); });
      return { body, masks: c.toDataURL('image/webp', 0.8) };
    }, { FRONT: list('FRONT'), BACK: list('BACK') });
    save('body', out.body); save('muscles', out.masks); console.log('body and', list('FRONT').length + list('BACK').length, 'muscle masks'); await page.reload();
  }

  if (want('thumbs')) {
    if (want('body')) { await browser.close(); server.close(); require('child_process').execFileSync(process.execPath, [__filename, 'thumbs'], { stdio: 'inherit' }); return; }
    global.window = {}; require(path.join(PUB, 'js/data/exercises.js')); const lib = new Map(global.window.EXERCISES.map((e) => [e.id, { primary: e.primary, secondary: e.secondary }]));
    const have = await page.evaluate(() => Object.keys(window.MOVES)); const todo = (ids.length ? ids : have).filter((id) => have.includes(id) && lib.has(id)); let bytes = 0;
    for (const id of todo) {
      const urls = await page.evaluate(({ id, ex, pose }) => { const st = window.st, mv = window.MOVES[id]; st.show(mv, ex); const [go] = mv.tempo || [1.6]; const at = mv.thumb != null ? mv.thumb : pose != null ? pose : mv.cycle === 'loop' ? 0.12 : 0.62; window.at = mv.cycle === 'loop' ? at * st.motion.length : mv.path ? at * mv.path[0][1] : at * go; const now = st.state(window.at); st.gear.forEach((g) => g.update && g.update(now)); st.pts = st.points(now); return [192, 384].map((px) => shot(px, px).toDataURL('image/webp', 0.82)); }, { id, ex: lib.get(id), pose: POSE[id] });
      save(id, urls[0]); save(`big/${id}`, urls[1]); bytes += (urls[0].length + urls[1].length) * 0.75;
    }
    console.log(todo.length, 'exercises in two sizes,', Math.round(bytes / 1024), 'KB'); const missing = [...lib.keys()].filter((id) => !have.includes(id)); if (missing.length) console.log('no movement yet for', missing.length, 'exercises:', missing.join(' '));
  }
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
