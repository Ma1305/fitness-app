/* The 3D stage: one WebGL canvas that shows the mannequin doing a move, or standing still with muscles coloured. */
import * as T from '../../vendor/three/three.module.min.js';
import { Rig } from './rig.js';
import { Motion } from './motion.js';
import { build, MAT } from './gear.js';
import { add, sub, mul, qrot, len } from './math.js';

const BASE = new URL('../../', import.meta.url).href; const UP = new T.Vector3(0, 1, 0);
const mergePose = (a, b) => { const o = Object.assign({}, a); for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] ? mergePose(o[k], b[k]) : b[k]; return o; };
const HOT = [0.93, 0.115, 0.03], WARM = [0.87, 0.36, 0.24];

const DQ_VERT = `
attribute vec4 aSkin; attribute vec4 aWgt; attribute vec4 aMus; attribute float aAo;
uniform vec4 uDq[BONES2]; uniform vec4 uMus[MUSCLES]; uniform vec2 uSide[MUSCLES]; varying vec4 vGlow; varying float vAo; varying vec3 vRest;
vec4 dqR, dqD;
void dqBlend() {
  int a = int(aSkin.x + .5) * 2, b = int(aSkin.y + .5) * 2, c = int(aSkin.z + .5) * 2, d = int(aSkin.w + .5) * 2;
  vec4 r0 = uDq[a], r1 = uDq[b], r2 = uDq[c], r3 = uDq[d];
  float s1 = dot(r0, r1) < 0. ? -aWgt.y : aWgt.y, s2 = dot(r0, r2) < 0. ? -aWgt.z : aWgt.z, s3 = dot(r0, r3) < 0. ? -aWgt.w : aWgt.w;
  dqR = r0 * aWgt.x + r1 * s1 + r2 * s2 + r3 * s3; dqD = uDq[a + 1] * aWgt.x + uDq[b + 1] * s1 + uDq[c + 1] * s2 + uDq[d + 1] * s3;
  float l = 1. / length(dqR); dqR *= l; dqD *= l; dqD -= dqR * dot(dqR, dqD);
}
vec3 dqTurn(vec3 v) { return v + 2. * cross(dqR.xyz, cross(dqR.xyz, v) + dqR.w * v); }
vec3 dqMove(vec3 v) { return dqTurn(v) + 2. * (dqR.w * dqD.xyz - dqD.w * dqR.xyz + cross(dqR.xyz, dqD.xyz)); }
void muscleGlow() { vec4 m0 = uMus[int(aMus.x + .5)], m1 = uMus[int(aMus.y + .5)]; float lr = smoothstep(-.03, .03, position.x); vec2 s0 = uSide[int(aMus.x + .5)], s1 = uSide[int(aMus.y + .5)]; float w0 = aMus.z / 255. * m0.a * mix(s0.y, s0.x, lr), w1 = aMus.w / 255. * m1.a * mix(s1.y, s1.x, lr); float w = min(1., w0 + w1); vGlow = vec4((m0.rgb * w0 + m1.rgb * w1) / max(1e-4, w0 + w1) * w, w); vAo = aAo; vRest = position; }
`;

let bodyP = null;
export const loadBody = () => (bodyP = bodyP || fetch(BASE + 'figure/body.bin').then((r) => { if (!r.ok) throw new Error('figure ' + r.status); return r.arrayBuffer(); }).then((buf) => {
  const n = new Uint32Array(buf, 0, 1)[0]; const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n; const N = head.verts;
  const take = (C, k) => { const a = new C(buf, o, k); o += a.byteLength; return a; };
  const p = take(Uint16Array, N * 4), nr = take(Int8Array, N * 4), si = take(Uint8Array, N * 4), sw = take(Uint8Array, N * 4), mu = take(Uint8Array, N * 4), ix = take(Uint16Array, head.skin + head.shorts);
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), ao = new Float32Array(N);
  for (let i = 0; i < N; i++) { for (let a = 0; a < 3; a++) { pos[i * 3 + a] = head.lo[a] + (p[i * 4 + a] / 65535) * (head.hi[a] - head.lo[a]); nor[i * 3 + a] = nr[i * 4 + a] / 127; } ao[i] = nr[i * 4 + 3] / 127; }
  const geo = (start, count) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('aSkin', new T.BufferAttribute(si, 4)); g.setAttribute('aWgt', new T.BufferAttribute(sw, 4, true)); g.setAttribute('aMus', new T.BufferAttribute(mu, 4)); g.setAttribute('aAo', new T.BufferAttribute(ao, 1)); g.setIndex(new T.BufferAttribute(ix, 1)); g.setDrawRange(start, count); return g; };
  return { head, skin: geo(0, head.skin), shorts: geo(head.skin, head.shorts) };
}).catch((e) => { bodyP = null; throw e; }));

// library muscle names -> regions on the body
export const REGIONS = { back: ['lats', 'upper-back'], shoulders: ['front-delts', 'side-delts', 'rear-delts'], 'upper-back': ['upper-back', 'traps'], 'full-body': [], cardio: [], core: ['abs', 'obliques'] };
const regionsOf = (m) => REGIONS[m] || [m];
const ARM = ['front-delts', 'side-delts', 'rear-delts', 'biceps', 'triceps', 'forearms'], LEG = ['quads', 'hamstrings', 'glutes', 'hip-adductors', 'hip-abductors', 'calves', 'shins'];

// joint guides: a glowing V along the two bones that meet at a joint, or a line up the spine
const GUIDE = { elbow: (a) => [a.shoulderW, a.elbowW, a.wristW], knee: (a) => [a.hipW, a.kneeW, a.ankleW], hip: (a, r) => [r.carry('spine02', [0, 1.3, 0]), a.hipW, a.kneeW], shoulder: (a, r) => [r.carry('spine05', [0, 1.0, 0]), a.shoulderW, a.elbowW], ankle: (a) => [a.kneeW, a.ankleW, a.soleW] };
const LINE = new T.CylinderGeometry(1, 1, 1, 10);
const guidePoints = (name, st) => { if (name === 'spine') return [['hips', [0, 0.98, -0.09]], ['spine04', [0, 1.09, -0.075]], ['spine03', [0, 1.17, -0.08]], ['spine02', [0, 1.28, -0.105]], ['spine01', [0, 1.42, -0.095]], ['neck01', [0, 1.53, -0.03]]].map(([b, p]) => st.rig.carry(b, p)); const m = /^(\w+?)([LR])$/.exec(name); return m && GUIDE[m[1]] ? GUIDE[m[1]](st.side[m[2]], st.rig) : null; };

export class Stage {
  constructor(opts) {
    const o = opts || {}; this.canvas = o.canvas || document.createElement('canvas'); this.canvas.className = 'fig-canvas';
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: !!o.keep });
    const r = this.renderer; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 0.94; r.shadowMap.enabled = true; r.shadowMap.type = T.VSMShadowMap; r.setClearColor(0, 0);
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(27, 1, 0.1, 40); this.az = 35; this.el = 8; this.spin = 0; this.tilt = 0;
    this.lights(); this.floor(); this.clock = 0; this.speed = 1; this.playing = false; this.gear = []; this.gearRoot = new T.Group(); this.scene.add(this.gearRoot);
    this.uniforms = null; this.move = null; this.ready = loadBody().then((b) => this.body(b));
  }

  lights() {
    const s = this.scene; const env = new T.Scene(); const strip = (x, y, z, w, h, k, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c || 0xffffff).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    env.background = new T.Color(0x0d0f13); strip(0, 5, 1.5, 6, 4, 3.4); strip(-5, 1.5, 3, 2.4, 5, 2.0); strip(5, 1, -3, 1.6, 6, 3.0, 0xe4ebf7); strip(-4.5, 1, -4, 1.4, 6, 2.2, 0xe4ebf7); strip(0, -4, 0, 8, 8, 0.22);
    const pm = new T.PMREMGenerator(this.renderer); s.environment = pm.fromScene(env, 0.035).texture; s.environmentIntensity = 0.42; pm.dispose();
    const key = (this.key = new T.DirectionalLight(0xfff3e6, 2.7)); key.position.set(-1.5, 3.6, 2.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 3.5; key.shadow.blurSamples = 10; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; const c = key.shadow.camera; c.left = c.bottom = -1.7; c.right = c.top = 1.7; c.near = 0.5; c.far = 9; s.add(key, key.target);
    const rim = (this.rim = new T.DirectionalLight(0xb9d0ff, 2.2)); rim.position.set(2.2, 2.0, -3); s.add(rim); const rim2 = (this.rim2 = new T.DirectionalLight(0xc8d6ff, 0.8)); rim2.position.set(-3, 1.2, -2); s.add(rim2); s.add(new T.HemisphereLight(0xdfe8ff, 0x14161b, 0.32));
  }
  floor() {
    const g = new T.PlaneGeometry(9, 9); g.rotateX(-Math.PI / 2); const sh = new T.Mesh(g, new T.ShadowMaterial({ opacity: 0.42 })); sh.receiveShadow = true; sh.position.y = 0.0005; this.scene.add(sh);
    const glow = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 p; void main(){ float r = length(p); float a = smoothstep(2.6, .2, r) * .10; float ring = smoothstep(.012, .0, abs(r - 1.25)) * .05; gl_FragColor = vec4(vec3(.62,.70,.84), a + ring); }' })); glow.renderOrder = -1; this.scene.add(glow); this.floorMesh = sh; this.floorGlow = glow;
  }
  body(b) {
    this.rig = new Rig(b.head); const n = b.head.bones.length; this.muscles = b.head.muscles;
    const mus = b.head.muscles.map(() => new T.Vector4(1, 0.3, 0.1, 0)); this.uniforms = { uDq: { value: [...Array(n * 2)].map(() => new T.Vector4()) }, uMus: { value: mus }, uSide: { value: b.head.muscles.map(() => new T.Vector2(1, 1)) }, uPulse: { value: 0.3 } };
    const defs = { BONES2: n * 2, MUSCLES: mus.length };
    const patch = (mat, kind) => { mat.defines = Object.assign(mat.defines || {}, defs); mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DQ_VERT).replace('#include <begin_vertex>', (kind === 'depth' ? 'dqBlend();\n' : '') + 'vec3 transformed = dqMove(position);').replace('#include <beginnormal_vertex>', 'dqBlend(); muscleGlow(); vec3 objectNormal = dqTurn(normal);');
      if (kind === 'depth') { sh.vertexShader = sh.vertexShader.replace('varying vec4 vGlow; varying float vAo; varying vec3 vRest;', 'vec4 vGlow; float vAo; vec3 vRest;'); return; }
      const k = kind === 'shorts' ? '0.80' : '0.94';
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGlow; varying float vAo; varying vec3 vRest; uniform float uPulse;')
        .replace('#include <color_fragment>', `${kind === 'skin' ? 'if (abs(vRest.x) < .27 && vRest.y > .741 + .04 * (abs(vRest.x) - .13) && vRest.y < 1.001) discard;' : ''} float gl = smoothstep(.02, .85, vGlow.a) * ${k}; vec3 gc = vGlow.rgb / max(vGlow.a, 1e-3); diffuseColor.rgb = mix(diffuseColor.rgb * mix(1., vAo, .72), gc, gl);`)
        .replace('#include <emissivemap_fragment>', 'float fr = pow(1. - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.); totalEmissiveRadiance += gc * gl * (uPulse + fr * .5);'); };
      mat.customProgramCacheKey = () => kind; return mat; };
    const skin = patch(new T.MeshPhysicalMaterial({ color: 0xb4b9c2, roughness: 0.5, metalness: 0.0, clearcoat: 0.18, clearcoatRoughness: 0.5 }), 'skin'), shorts = patch(new T.MeshStandardMaterial({ color: 0x23262c, roughness: 0.8, polygonOffset: true, polygonOffsetUnits: -900 }), 'shorts'); // about 1 cm nearer, so a folded belly never shows through the cloth
    this.man = new T.Group(); for (const [g, m] of [[b.skin, skin], [b.shorts, shorts]]) { const x = new T.Mesh(g, m); x.frustumCulled = false; x.castShadow = x.receiveShadow = true; x.customDepthMaterial = patch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 'depth'); this.man.add(x); }
    this.scene.add(this.man);
  }

  // act: { muscle: 0..1 } or { muscle: [r, g, b, strength] }
  paint(act) { this.muscles.forEach((m, i) => { const v = act[m]; const u = this.uniforms.uMus.value[i]; if (v == null) u.w = 0; else if (Array.isArray(v)) u.set(v[0], v[1], v[2], v[3]); else { const c = v > 0.7 ? HOT : WARM; u.set(c[0], c[1], c[2], v > 0.7 ? 1 : 0.62); } }); }
  // side 'L' or 'R' (of the figure) limits the glow to that half, for one-sided work; { arms: 'R', legs: 'L' } does so for each part
  highlight(primary, secondary, side) { this.muscles.forEach((m, i) => { const s = side && typeof side === 'object' ? (ARM.includes(m) ? side.arms : LEG.includes(m) ? side.legs : null) : side; this.uniforms.uSide.value[i].set(s === 'R' ? 0 : 1, s === 'L' ? 0 : 1); }); const act = {}; (secondary || []).forEach((m) => regionsOf(m).forEach((r) => { act[r] = 0.5; })); (primary || []).forEach((m) => regionsOf(m).forEach((r) => { act[r] = 1; })); this.paint(act); }

  // show a move: { view, tempo, gear, base, keys, ... }; ex supplies the muscles
  show(move, ex) {
    // frees graphics memory of the last equipment; materials are shared and stay
    this.gearRoot.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.gearRoot.clear(); this.gear = (move.gear || []).map(build); this.gear.forEach((g) => this.gearRoot.add(g.obj));
    this.move = move; this.wrong = false; this.motion = new Motion(move); this.setGuides(move.guide); this.clock = 0; this.highlight(move.primary || (ex && ex.primary), move.secondary || (ex && ex.secondary), move.side); [this.az, this.el] = move.view || [35, 8]; this.spin = 0; this.tilt = 0; this.frameUp();
  }
  // swap between the correct movement and its common mistake; the camera framing covers both
  variant(on) { const w = this.move.wrong; return on && w ? { ...this.move, base: w.base ? mergePose(this.move.base, w.base) : this.move.base, keys: w.keys || this.move.keys, tempo: w.tempo || this.move.tempo, seconds: w.seconds || this.move.seconds } : this.move; }
  mistake(on) { const w = this.move && this.move.wrong; this.wrong = !!(on && w); this.motion = new Motion(this.variant(this.wrong)); this.setGuides(this.wrong ? w.guide || this.move.guide : this.move.guide); }
  setGuides(g) {
    (this.guides || []).forEach((x) => { this.scene.remove(x.obj); x.obj.children.forEach((m) => m.material.dispose()); }); this.guides = []; if (!g || this.noGuides) return; const color = this.wrong ? 0xff3b30 : 0x30e070;
    for (const name of [].concat(g)) { const obj = new T.Group(); const parts = []; for (let i = 0; i < (name === 'spine' ? 5 : 2); i++) { const mk = (r, o, c, order) => { const m = new T.Mesh(LINE, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, toneMapped: false })); m.renderOrder = order; m.userData.r = r; obj.add(m); return m; }; parts.push([mk(0.017, 0.20, color, 10), mk(0.0105, 0.55, 0x0b0d10, 11), mk(0.0068, 1, color, 12)]); } this.guides.push({ name, obj, parts }); this.scene.add(obj); }
  }
  drawGuides(st) { for (const g of this.guides || []) { const p = guidePoints(g.name, st); g.obj.visible = !!p; if (!p) continue; g.parts.forEach((ms, i) => { const a = p[i], b = p[i + 1]; for (const m of ms) { m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); const L = len(sub(b, a)); m.scale.set(m.userData.r, L, m.userData.r); m.quaternion.setFromUnitVectors(UP, new T.Vector3((b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L)); } }); } }
  state(sec) { const m = this.motion.at(sec); this.rig.solve(m.pose); return { pose: m.pose, u: m.u, t: sec, side: this.rig.side, bar: this.rig.bar, rig: this.rig, carry: (b, p) => this.rig.carry(b, p) }; }
  // points that must stay in frame over the whole repetition
  points(st) { const s = st.side, r = this.rig; const out = [r.carry('head', [0, 1.80, 0.05]), r.carry('head', [0, 1.62, 0.17]), r.carry('hips', [0, 0.95, -0.14]), r.carry('spine01', [0.2, 1.4, 0]), r.carry('spine01', [-0.2, 1.4, 0])]; const db = (this.move.gear || []).some((g) => g.type === 'dumbbell'); for (const k of ['L', 'R']) if (db) out.push(add(s[k].gripW, mul(s[k].thumbW, 0.15)), add(s[k].gripW, mul(s[k].thumbW, -0.15))); for (const k of ['L', 'R']) out.push(s[k].gripW, s[k].elbowW, s[k].kneeW, s[k].heelW, add(s[k].toeW, qrot(r.R['toe' + k], [0, 0, 0.09]))); if (st.bar) { const h = this.move.barFit == null ? 0.45 : this.move.barFit; out.push(add(st.bar.p, mul(st.bar.dir, h)), add(st.bar.p, mul(st.bar.dir, -h))); } return out; }
  frameUp() {
    const pts = []; const main = this.motion; for (const m of this.move.wrong ? [new Motion(this.variant(true)), main] : [main]) { this.motion = m; for (let i = 0; i < 10; i++) { const st = this.state((m.length * i) / 10); this.gear.forEach((g) => g.update && g.update(st)); pts.push(...this.points(st)); } } (this.move.fit || []).forEach((p) => pts.push(p));
    this.pts = pts; this.fitCamera();
  }
  fitCamera() {
    if (!this.pts) return; const a = (this.az + this.spin) * Math.PI / 180, e = (this.el + this.tilt) * Math.PI / 180; const back = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], right = [Math.cos(a), 0, -Math.sin(a)], up = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)]; const d3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const tv = Math.tan((this.camera.fov / 2) * Math.PI / 180), th = tv * this.camera.aspect; let l = 1e9, r = -1e9, b = 1e9, t = -1e9; for (const p of this.pts) { const x = d3(p, right), y = d3(p, up); l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y); }
    const cx = (l + r) / 2, cy = (b + t) / 2; let dist = 0; const pad = this.move && this.move.zoom ? 1 / this.move.zoom : 1; for (const p of this.pts) { const x = Math.abs(d3(p, right) - cx) + 0.07, y = Math.abs(d3(p, up) - cy) + 0.07, z = d3(p, back); dist = Math.max(dist, x / th + z, y / tv + z); }
    dist *= pad * 1.02; const c = add(add(mul(right, cx), mul(up, cy)), mul(back, dist)); this.camera.position.set(...c); const look = add(mul(right, cx), mul(up, cy)); this.camera.lookAt(...look); this.dist = dist;
    // lights travel with the camera so the figure is always lit from the front with a rim from behind
    const place = (lt, x, y, z) => { const p = add(add(mul(right, x), [0, y, 0]), mul([Math.sin(a), 0, Math.cos(a)], z)); lt.position.set(p[0] + look[0], p[1], p[2] + look[2]); }; const f = [look[0], 0.7, look[2]]; place(this.key, -2.5, 3.7, 1.55); this.key.target.position.set(...f); place(this.rim, 2.3, 2.2, -2.8); place(this.rim2, -3, 1.2, -2);
  }
  resize(w, h, dpr) { this.renderer.setPixelRatio(Math.min(dpr || window.devicePixelRatio || 1, 2.5)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.fitCamera(); }
  render(sec) {
    if (!this.rig || !this.motion) return; const st = this.state(sec), phase = st.u; for (const g of this.gear) if (g.update) g.update(st);
    // equipment reads the place in the cycle from st.u and may leave the effort of the moment there; without that a loop glows once per cycle
    const effort = this.motion.loop && st.u === phase ? 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI) : Math.min(1, Math.max(0, st.u)); this.drawGuides(st);
    const q = this.uniforms.uDq.value, d = this.rig.dq; for (let i = 0; i < q.length; i++) q[i].fromArray(d, i * 4); this.uniforms.uPulse.value = 0.20 + 0.16 * Math.sin(effort * Math.PI * 0.5); this.renderer.render(this.scene, this.camera); return st;
  }
}
export { T, MAT, sub, len };
