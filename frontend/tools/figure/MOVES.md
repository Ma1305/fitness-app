# Writing a move (3D exercise animation)

Every exercise gets one entry in a `MOVES` object. The entry says where the hips are, how the trunk is bent and what hands and feet touch; the solver works out knees, elbows, wrists, fingers and spine, so feet stay planted and hands stay on the bar. Study `public/js/figure/moves/basics.js` first.

## World and body
Metres and degrees. +y up, floor at y = 0. The figure faces +z at rest; +x is ITS LEFT. Lying on the back = `rot: [-90,0,0]` (head towards -z, feet towards +z). Face down = `rot: [90,0,0]` (head towards +z).
Body when standing with feet flat and hips at y 0.957: knee 0.52, hip joint 0.957 (x ±0.112), navel 1.07, nipple line 1.29, shoulder joint 1.42 (x ±0.21), chin 1.55, eyes 1.70, top of head 1.79. Upper arm 0.26, forearm 0.27, shoulder to grip with straight arm 0.61 (grip hangs at y about 0.81, reaches y about 2.08 overhead). Thigh 0.44, shin 0.45, ankle 0.074 above the sole, ball of the foot 0.145 in front of the ankle, heel 0.05 behind it.
Thickness (measured on the skin): lying flat on a bench (pad 0.43) hips [0,0.506,-0.06] rot -79 spine -15 neck -8 touches with hips and upper back; 30 degree incline with seatTilt 8: hips [0,0.514,-0.011] rot -50 spine -14 neck -12; 80 degree backrest: hips [0,0.53,0.045] rot -6.8 spine -4; on a mat: hips y 0.095 rot -80 spine -14 neck -14 (a neutral neck leaves the head 5 cm in the air). The bar on the chest is about 0.27 above the pad; sitting, the hip joints are about 0.095 above the seat; face down the hip joints are about 0.12 above the surface. The skin is about 0.045 below a kneeling knee joint and 0.03 below an elbow joint resting on something.

## A move
```js
'exercise-id': {
  view: [azimuth, elevation],   // camera: 0 = front, 90 = seen from its left side, 180 = behind. Pick the angle that shows the movement best, usually 40-75; back exercises often 115-150. Elevation 4-14
  tempo: [there, hold, back, rest], // seconds from key 0 to the last key, pause, return, pause. Lowering is always the slower phase
  guide: ['elbowL'],            // glowing joint line(s): elbow|knee|hip|shoulder|ankle + L|R, or 'spine'. Choose the joint that defines good form; use the side facing the camera (L for view 0..180, R for 180..360)
  gear: [ ... ],                // see below
  base: { ...pose shared by all keys... },
  keys: [ {start pose changes}, {end pose changes} ],  // key 0 = start of the repetition as a coach describes it. 3+ keys allowed for curved paths
  wrong: { text: 'Short label, max 60 chars', keys: [...], base: {...optional changes...}, guide: ['spine'] }, // the most common mistake, clearly visible but not absurd
  // optional: primary/secondary (muscles) only if the library entry is wrong; barFit: half length of bar kept in frame (0.4-0.8); fit: [[x,y,z],...] extra points to keep in frame; zoom: 1.1
}
```
Cyclic moves (walking, cycling, rowing, climbers): `cycle: 'loop', seconds: 1.2, keys: [k0, k1, k2, k3]` evenly spaced in time, smooth curve through all keys and back to k0. Alternating strength moves (lunges, dead bug, bird dog): `path: [[toKey, seconds, hold], ...]` ending back at key 0. Static holds (planks): two nearly identical keys (breathing: 1 cm) with a slow tempo.

## Pose
- `hips: [x,y,z]` midpoint of the hip joints. `rot: [pitch, yaw, roll]` of the pelvis: pitch + = trunk leans forward, yaw + = turns to its left, roll + = leans to its left.
- `spine: [flex, side, twist]` extra bend of the back over the pelvis (+ = rounds forward, leans left, turns left). Neutral = 0. `neck: [flex, side, twist]` (+ = chin down). `look: [x,y,z]` optional gaze direction. `shrug: [lift, forward]` shoulder blades in degrees (+ up, + forward/protracted; use -8..-16 for "shoulders down and back"); the girdle already follows the arms on its own.
- `arms` (both, mirrored) or `armL` / `armR` (override one side). `legs`, `legL`, `legR` likewise. Values in `arms`/`legs` are written for the LEFT side (+x); the right is mirrored automatically.

Arm, one of (use the same form in every key of a move):
1. Holding the pose's bar: `{ bar: 0.36 }` = half the grip width. `under: true` for an underhand grip. Set `bar: { p: [x,y,z] }` in the pose. A bar carried on the back: `bar: { in: 'back', p: [0,0.085,-0.01] }` (also `in: 'chest'|'hips'`: position relative to that body part). A bar hanging from the arms: `bar: { follow: 'hands' }` with arms in form 3 (deadlifts, shrugs, rows, curls).
2. Hand at a point: `{ grip: [x,y,z], thumb: [x,y,z] }` = middle of the handle in the palm, and the direction from little finger to thumb along the handle. Thumb: palms facing each other (neutral) with forearms horizontal = `[0,1,0]`; palms down/pronated = `[-1,0,0]` (inwards) for the left hand; palms up/supinated = `[1,0,0]`.
3. By angles, for arcs (raises, flyes, curls, hanging arms): `{ dir: [x,y,z], bend: 15, fore: [x,y,z], thumb: [...] }` = direction of the upper arm, elbow bend in degrees, the side towards which the forearm bends, handle direction.
4. Flat hand on a surface: `{ flat: [x,y,z], fingers: [..], palm: [0,-1,0] }`.
All forms take `elbow: [x,y,z]` (where the elbow points; for form 3 only if `fore` is missing) and `hand: 'bar'|'fist'|'flat'|'hook'|'relax'`, `wrist: deg`, `curl: 0..1`. Add `in: 'chest'|'hips'|'head'|'back'` to give points and directions relative to that body part (origin: chest [0,1.36,0.02], back [0,1.36,-0.12], head centre, hip midpoint) e.g. hands behind the head: `{ in: 'head', flat: [0.09, 0.0, -0.10], fingers: [-1,0.2,0], palm: [-0.4,0,1], elbow: [1,0.2,0.2] }`. No arm spec = relaxed at the side.

Leg, one of:
1. Planted: `{ foot: [x,y,z], yaw: 10 }` = point on the floor under the ankle, toes turned out. `at: 'ball'` + `pitch: 40` = on the ball of the foot with the heel up, `foot` is then the ball's contact point; `at: 'heel'`; `at: 'ankle'` = the point is the ankle joint itself; `pitch` + = toes down. `knee: [x,y,z]` = where the knee points (default: over the toes).
2. By angles: `{ dir: [x,y,z], bend: 90, knee: [0,0,1], ankle: 20 }` = thigh direction, knee bend, which way the kneecap faces, + ankle = toes pointed. Use this for kneeling, hanging, lying and machine leg moves.

Lessons from the first authors:
- `turn: degrees` with `hand: 'bar'` in arm form 3 fixes the hand to the forearm (about -90 palms up, 0 facing each other, 88 palms down) and keeps wrists straight; prefer it to `thumb` for curls and raises. When two keys use opposite `thumb` directions add a small third component so the blend does not pass through zero.
- Never write `arms: {}`; leave it out for relaxed arms.
- Three or more keys in a `tempo` move now run through the middle keys at full speed (smooth curve), so curved paths are fine. `path` moves still ease every step; for lunges and steps `cycle: 'loop'` looks better.
- In squats and presses set the knees over the toes: `knee: [0.32,0,1]` for yaw 14, `[0.5,0,1]` for yaw 20.
- One-sided work: `side: 'L'` or `'R'` on the move lights up only that half of the body.
- Two-handed ropes: `attach: 'rope'` misses the fists; use the gear `cable-arms-rope` from moves/cable-arms.js. A tower in front of the lifter must not cast shadows on the chest: set castShadow and receiveShadow false on its meshes as moves/cable-arms.js does.
- `at: 'ball'` with a raised heel: the toes sink about 1.5 cm at pitch 58; raise the point by 0.031*(1-cos pitch).

## Gear
Free: `{type:'barbell', plates:'heavy|medium|light|none'}` follows the pose's bar; `{type:'fixedbar', width:0.42, ez:true}` short pre-loaded or EZ bar; `{type:'dumbbell', hand:'L'|'R'}`; `{type:'dumbbell2', dir:[0,1,0], offset:[..]}` one dumbbell in both hands; `{type:'kettlebell'}` between both hands or `hand:'L'`, `hang:true` to keep it vertical.
Benches: `{type:'bench', back:0|30|45|-15|80, height:0.43, seat:0.38, seatTilt, footRoll:true, p:[0,0,0]}`: the seat/back joint is at p, the backrest runs towards -z, the sitter's feet point to +z. Put the hips near z -0.06 and add the thickness above. For an incline bench the trunk pitch is `-(90 - back)`. `{type:'uprights', z, height, hook, x}`; `{type:'pullupbar', height:2.3, width, z}`; `{type:'box', size:[w,h,d], p, mat:'rubber|pad|frame'}`; `{type:'mat', p, w, l}`.
Cable: `{type:'cable', p:[x,0,z], face:0..360, height, to:'hands'|'handL'|'handR'|'bar'|'footL'|'footR', attach:'handle|rope|bar|lat|v|cuff', w}`; `face` is the direction the tower faces (0 = +z, 180 = -z, 90 = +x). The pulley sits at `height`. Add `bare:true` to draw only pulley and cable.
Machine parts: `{type:'seat', height, back (deg reclined), backHeight, depth, width, p, backZ}` (sitter faces +z); `{type:'stack', p, face}` weight stack tower; `{type:'handles', len}` grip tubes in the hands; `{type:'lever', pivot:[x,y,z], to:'gripL|gripR|hands|ankles|ankleL|knees|elbowL|...', offset, via, mirror:true}` moving arm from a fixed pivot; `{type:'roller', at:'shin|thigh|forearm', side:'front|back', along:0..1}` padded roller on the limbs; `{type:'follow', bone:'spine01|spine02|hips|head|thighBL|shinAL|footL|handL...', shape:'pad|tube|disc|ball', p, size, rot}` anything fixed to a body part, in rest-pose coordinates (standing figure above); `{type:'sled', size, rails:[[a,b],..], plates:2}` platform under both feet; `{type:'shape', items:[['pad', p, size, rot], ['beam', a, b, w], ['tube', a, b, r], ['path', [points], r], ['disc', p, dir, r, w], ['ball', p, r]]}` static parts (last value may be a material name: frame chrome rubber pad plate light grip).
Custom gear: a group file may define its own builders with the primitives exported by gear.js and `register({ name: (g) => ({ obj, update(st) {} }) })`. Prefer the parts above. Keep machines simple, recognisable and never in front of the figure from the chosen view.

## Tools
Run from `frontend/`. The movements live in `public/js/figure/moves/<group>.js`, listed in `public/js/figure/moves.js`.
- `node tools/figure/check-moves.mjs [ids]` checks reach, floor contact, joint ranges and required fields. It does not see equipment passing through the body, so look at the pictures too.
- `node tools/figure/render-moves.js <ids> --az 50,140 --t 0,0.5,1 [--wrong] [--out file.jpg]` renders a contact sheet.
- `node tools/build-figures.js <ids>` renders the small list pictures; `node tools/build-figures.js body` the front and back view with the muscle masks.
- `node tools/figure/build-body.js` rebuilds the body itself (see the top of the file).

## Quality bar (check every one of these by LOOKING at the renders, from at least two angles)
1. The movement is exactly the exercise: right start and end positions, full range, correct joint moving, correct grip and stance, as described in the library entry's setup and cues and as in its two photos.
2. Contact is real: feet on the floor or pedal, back and hips on the pads (no floating, no sinking more than ~2 cm), hands on handles, bar on the back/chest, cable to the hands, machine pads against the right part of the limb.
3. The body looks human in every frame: no knee or elbow bending the wrong way, no twisted wrists, neck in line with the spine, nothing passing through the body, balanced over the feet when standing.
4. The bar or handle path is the real one (vertical for squats and presses, arcs for raises and flyes: use form 3 or a third key).
5. The view shows the working joint and the main muscle; nothing blocks it.
6. The mistake variant shows a genuine common error, named in plain words.
