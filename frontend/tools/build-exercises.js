// Builds public/js/data/exercises.js from the source JSON files plus photo ids and app flags.
const fs = require('fs'); const path = require('path');
const src = JSON.parse(fs.readFileSync(path.join(__dirname, 'exercises.source.json'), 'utf8'));
const RENAME = { 'barbell-back-squat': 'back-squat', 'barbell-front-squat': 'front-squat', 'barbell-conventional-deadlift': 'conventional-deadlift', 'barbell-romanian-deadlift': 'romanian-deadlift', 'barbell-bench-press': 'bench-press', 'barbell-incline-bench-press': 'incline-bench-press', 'barbell-overhead-press': 'overhead-press' };
const IMG = { 'Back Squat': 'Barbell_Squat', 'Front Squat': 'Front_Barbell_Squat', 'Conventional Deadlift': 'Barbell_Deadlift', 'Romanian Deadlift': 'Romanian_Deadlift', 'Bench Press': 'Barbell_Bench_Press_-_Medium_Grip', 'Incline Bench Press': 'Barbell_Incline_Bench_Press_-_Medium_Grip', 'Overhead Press': 'Standing_Military_Press', 'Barbell Row': 'Bent_Over_Barbell_Row', 'Barbell Hip Thrust': 'Barbell_Hip_Thrust', 'Dumbbell Bench Press': 'Dumbbell_Bench_Press', 'Incline Dumbbell Press': 'Incline_Dumbbell_Press', 'One-Arm Dumbbell Row': 'One-Arm_Dumbbell_Row', 'Chest-Supported Dumbbell Row': 'Dumbbell_Incline_Row', 'Seated Dumbbell Shoulder Press': 'Seated_Dumbbell_Press', 'Goblet Squat': 'Goblet_Squat', 'Dumbbell Romanian Deadlift': 'Stiff-Legged_Dumbbell_Deadlift', 'Bulgarian Split Squat': 'Split_Squat_with_Dumbbells', 'Dumbbell Walking Lunge': 'Dumbbell_Lunges', 'Dumbbell Lateral Raise': 'Side_Lateral_Raise', 'Dumbbell Biceps Curl': 'Dumbbell_Bicep_Curl', 'Hammer Curl': 'Hammer_Curls', 'Dumbbell Overhead Triceps Extension': 'Seated_Triceps_Press', 'Incline Dumbbell Fly': 'Incline_Dumbbell_Flyes', 'Dumbbell Shrug': 'Dumbbell_Shrug', 'Leg Press': 'Leg_Press', 'Hack Squat': 'Hack_Squat', 'Leg Extension': 'Leg_Extensions', 'Seated Leg Curl': 'Seated_Leg_Curl', 'Lying Leg Curl': 'Lying_Leg_Curls', 'Lat Pulldown': 'Wide-Grip_Lat_Pulldown', 'Seated Cable Row': 'Seated_Cable_Rows', 'Machine Chest Press': 'Leverage_Chest_Press', 'Pec Deck': 'Butterfly', 'Machine Shoulder Press': 'Leverage_Shoulder_Press', 'Cable Lateral Raise': 'Standing_Low-Pulley_Deltoid_Raise', 'Cable Triceps Pushdown': 'Triceps_Pushdown_-_Rope_Attachment', 'Cable Curl': 'Standing_Biceps_Cable_Curl', 'Face Pull': 'Face_Pull', 'Standing Calf Raise': 'Standing_Calf_Raises', 'Seated Calf Raise': 'Seated_Calf_Raise', 'Hip Abduction Machine': 'Thigh_Abductor', 'Hip Adduction Machine': 'Thigh_Adductor', 'Assisted Pull-Up Machine': 'Band_Assisted_Pull-Up', 'Smith Machine Squat': 'Smith_Machine_Squat', 'Cable Crunch': 'Cable_Crunch', 'Pallof Press': 'Pallof_Press', 'Push-Up': 'Pushups', 'Pull-Up': 'Pullups', 'Chin-Up': 'Chin-Up', 'Dip': 'Dips_-_Triceps_Version', 'Inverted Row': 'Inverted_Row', 'Plank': 'Plank', 'Hanging Knee Raise': 'Hanging_Leg_Raise', 'Glute Bridge': 'Butt_Lift_Bridge', 'Bodyweight Squat': 'Bodyweight_Squat', 'Dead Bug': 'Dead_Bug', 'Ab Wheel Rollout': 'Ab_Roller', 'Side Plank': 'Side_Bridge', 'Treadmill Walk': 'Walking_Treadmill', 'Treadmill Incline Walk': 'Walking_Treadmill', 'Treadmill Run': 'Running_Treadmill', 'Treadmill Intervals': 'Jogging_Treadmill', 'Stationary Bike': 'Bicycling_Stationary', 'Rowing Machine': 'Rowing_Stationary', 'Stair Climber': 'Stairmaster', 'Elliptical': 'Elliptical_Trainer' };
// ---- batch 2 (tools/exercises2.source.json): name -> id + photo; the photo set's Air_Bike is a bicycle crunch, not the fan bike ----
const BATCH2 = {
  'Ab Crunch Machine': ['ab-crunch-machine', 'Ab_Crunch_Machine'], 'Torso Rotation Machine': ['torso-rotation-machine', null], 'Back Extension': ['back-extension', 'Hyperextensions_Back_Extensions'], 'Chest-Supported Machine Row': ['machine-row', 'Lying_T-Bar_Row'], 'Reverse Pec Deck': ['reverse-pec-deck', 'Reverse_Machine_Flyes'], 'Cable Crossover': ['cable-crossover', 'Cable_Crossover'], 'Cable Pull-Through': ['cable-pull-through', 'Pull_Through'], 'Cable Glute Kickback': ['cable-glute-kickback', 'One-Legged_Cable_Kickback'], 'Glute-Ham Raise': ['glute-ham-raise', 'Glute_Ham_Raise'], 'Calf Press on Leg Press': ['leg-press-calf-raise', 'Calf_Press_On_The_Leg_Press_Machine'], 'Smith Machine Bench Press': ['smith-machine-bench-press', 'Smith_Machine_Bench_Press'], 'Smith Machine Incline Press': ['smith-machine-incline-press', 'Smith_Machine_Incline_Bench_Press'], 'T-Bar Row': ['t-bar-row', 'T-Bar_Row_with_Handle'], 'Machine Preacher Curl': ['machine-preacher-curl', 'Machine_Preacher_Curls'], 'Machine Triceps Extension': ['machine-triceps-extension', 'Machine_Triceps_Extension'], 'Seated Dip Machine': ['dip-machine', 'Dip_Machine'], 'Straight-Arm Pulldown': ['straight-arm-pulldown', 'Straight-Arm_Pulldown'], 'Close-Grip Lat Pulldown': ['close-grip-lat-pulldown', 'Close-Grip_Front_Lat_Pulldown'], 'Cable Overhead Triceps Extension': ['cable-overhead-triceps-extension', 'Cable_Rope_Overhead_Triceps_Extension'], 'Cable Rear Delt Fly': ['cable-rear-delt-fly', 'Cable_Rear_Delt_Fly'], 'Cable Woodchop': ['cable-woodchop', 'Standing_Cable_Wood_Chop'], 'Machine Incline Chest Press': ['machine-incline-chest-press', 'Leverage_Incline_Chest_Press'], 'Machine Lateral Raise': ['machine-lateral-raise', null],
  'Sumo Deadlift': ['sumo-deadlift', 'Sumo_Deadlift'], 'Trap Bar Deadlift': ['trap-bar-deadlift', 'Trap_Bar_Deadlift'], 'Good Morning': ['good-morning', 'Good_Morning'], 'Barbell Shrug': ['barbell-shrug', 'Barbell_Shrug'], 'Barbell Curl': ['barbell-curl', 'Barbell_Curl'], 'EZ-Bar Curl': ['ez-bar-curl', 'EZ-Bar_Curl'], 'Preacher Curl': ['preacher-curl', 'Preacher_Curl'], 'Skull Crusher': ['skull-crusher', 'EZ-Bar_Skullcrusher'], 'Close-Grip Bench Press': ['close-grip-bench-press', 'Close-Grip_Barbell_Bench_Press'], 'Decline Bench Press': ['decline-bench-press', 'Decline_Barbell_Bench_Press'], 'Push Press': ['push-press', 'Push_Press'], 'Landmine Press': ['landmine-press', 'Single-Arm_Linear_Jammer'], 'Reverse Curl': ['reverse-curl', 'Reverse_Barbell_Curl'],
  'Arnold Press': ['arnold-press', 'Arnold_Dumbbell_Press'], 'Dumbbell Front Raise': ['dumbbell-front-raise', 'Front_Dumbbell_Raise'], 'Bent-Over Rear Delt Fly': ['bent-over-rear-delt-fly', 'Seated_Bent-Over_Rear_Delt_Raise'], 'Incline Dumbbell Curl': ['incline-dumbbell-curl', 'Incline_Dumbbell_Curl'], 'Concentration Curl': ['concentration-curl', 'Concentration_Curls'], 'Dumbbell Pullover': ['dumbbell-pullover', 'Straight-Arm_Dumbbell_Pullover'], 'Dumbbell Triceps Kickback': ['dumbbell-triceps-kickback', 'Tricep_Dumbbell_Kickback'], 'Dumbbell Step-Up': ['dumbbell-step-up', 'Dumbbell_Step_Ups'], 'Dumbbell Reverse Lunge': ['dumbbell-reverse-lunge', 'Dumbbell_Rear_Lunge'], 'Dumbbell Wrist Curl': ['dumbbell-wrist-curl', 'Seated_Dumbbell_Palms-Up_Wrist_Curl'], 'Kettlebell Swing': ['kettlebell-swing', 'One-Arm_Kettlebell_Swings'], "Farmer's Carry": ['farmers-carry', 'Farmers_Walk'], 'Dumbbell Floor Press': ['dumbbell-floor-press', 'Dumbbell_Floor_Press'],
  'Crunch': ['crunch', 'Crunches'], 'Sit-Up': ['sit-up', 'Sit-Up'], 'Reverse Crunch': ['reverse-crunch', 'Reverse_Crunch'], 'Lying Leg Raise': ['lying-leg-raise', 'Flat_Bench_Lying_Leg_Raise'], 'Hanging Leg Raise': ['hanging-leg-raise', 'Hanging_Leg_Raise'], 'Decline Crunch': ['decline-crunch', 'Decline_Crunch'], 'Russian Twist': ['russian-twist', 'Russian_Twist'], 'Bicycle Crunch': ['bicycle-crunch', 'Air_Bike'], 'Bird Dog': ['bird-dog', null], 'Superman': ['superman', 'Superman'], 'Bodyweight Lunge': ['bodyweight-lunge', 'Bodyweight_Walking_Lunge'], 'Box Jump': ['box-jump', 'Front_Box_Jump'], 'Nordic Hamstring Curl': ['nordic-hamstring-curl', 'Natural_Glute_Ham_Raise'], 'Copenhagen Plank': ['copenhagen-plank', null], 'Burpee': ['burpee', null],
  'Jump Rope': ['jump-rope', 'Rope_Jumping'], 'Outdoor Walk': ['outdoor-walk', 'Trail_Running_Walking'], 'Outdoor Run': ['outdoor-run', 'Trail_Running_Walking'], 'Outdoor Cycling': ['outdoor-cycling', 'Bicycling'], 'Air Bike': ['air-bike', null], 'Swimming': ['swimming', null], 'Ski Erg': ['ski-erg', null],
};
// ---- batch 3 (tools/exercises3.source.json): name -> id + photo ----
const BATCH3 = { 'Hollow Hold': ['hollow-hold', null], 'Barbell Overhead Triceps Extension': ['barbell-overhead-triceps-extension', 'Standing_Overhead_Barbell_Triceps_Extension'], 'Behind-the-Neck Press': ['behind-the-neck-press', 'Standing_Barbell_Press_Behind_Neck'] };
// batch 4 (tools/exercises4.source.json): name -> photo; the id is the name in kebab-case
const BATCH4 = {
  'Decline Dumbbell Press': 'Decline_Dumbbell_Bench_Press', 'Dumbbell Fly': 'Dumbbell_Flyes', 'Decline Dumbbell Fly': 'Decline_Dumbbell_Flyes',
  'Machine Decline Chest Press': 'Leverage_Decline_Chest_Press', 'Low-to-High Cable Fly': 'Low_Cable_Crossover', 'Diamond Push-Up': 'Push-Ups_-_Close_Triceps_Position',
  'Decline Push-Up': 'Decline_Push-Up', 'Incline Push-Up': 'Incline_Push-Up', 'Bench Dip': 'Bench_Dips', 'Assisted Dip Machine': null,
  'Smith Machine Shoulder Press': 'Smith_Machine_Overhead_Shoulder_Press', 'Seated Barbell Shoulder Press': 'Seated_Barbell_Military_Press',
  'Upright Row': 'Upright_Barbell_Row', 'Dumbbell Skull Crusher': 'Lying_Dumbbell_Tricep_Extension', 'Dumbbell Side Bend': 'Dumbbell_Side_Bend',
  'Bent-Over Dumbbell Row': 'Bent_Over_Two-Dumbbell_Row', 'Machine High Row': 'Leverage_High_Row', 'Machine Lat Pulldown': null, 'Machine Pullover': null,
  'Reverse-Grip Lat Pulldown': 'Underhand_Cable_Pulldowns', 'Single-Arm Lat Pulldown': 'One_Arm_Lat_Pulldown', 'Single-Arm Cable Row': 'Seated_One-arm_Cable_Pulley_Rows',
  'Machine Back Extension': null, 'Rack Pull': 'Rack_Pulls', 'Power Clean': 'Power_Clean', 'Cable Hammer Curl': 'Cable_Hammer_Curls_-_Rope_Attachment',
  'Dumbbell Preacher Curl': 'One_Arm_Dumbbell_Preacher_Curl', 'Bayesian Cable Curl': null, 'Spider Curl': 'Spider_Curl',
  'Reverse Wrist Curl': 'Seated_Dumbbell_Palms-Down_Wrist_Curl', 'Seated Leg Press': null, 'Single-Leg Press': null, 'Pendulum Squat': null, 'Belt Squat': null,
  'Dumbbell Squat': 'Dumbbell_Squat', 'Barbell Lunge': 'Barbell_Lunge', 'Lateral Lunge': null, 'Smith Machine Bulgarian Split Squat': 'Smith_Single-Leg_Split_Squat',
  'Smith Machine Romanian Deadlift': 'Smith_Machine_Stiff-Legged_Deadlift', 'Single-Leg Romanian Deadlift': 'Kettlebell_One-Legged_Deadlift', 'Hip Thrust Machine': null,
  'Glute Kickback Machine': null, 'Standing Leg Curl': 'Standing_Leg_Curl', 'Dumbbell Calf Raise': 'Standing_Dumbbell_Calf_Raise',
  'Mountain Climber': 'Mountain_Climbers',
};
// extra search words by id, never shown on screen; batches 2 to 4 also carry their own. The search itself handles plurals, hyphens and gym shorthand (db, rdl, ohp)
const ALIASES = {
  'lat-pulldown': ['lat pull', 'pulldown', 'wide grip pulldown', 'lateral pulldown', 'back', 'overhand lat pulldown'],
  'cable-crunch': ['rope crunch', 'kneeling crunch', 'upper abs'],
  'pec-deck': ['chest fly machine', 'butterfly', 'machine fly', 'pec fly', 'chest fly', 'fly machine', 'machine chest fly', 'seated machine fly', 'inner chest'],
  'machine-chest-press': ['chest press', 'seated chest press', 'machine bench press', 'hammer strength chest press', 'iso lateral chest press', 'plate loaded chest press'],
  'hanging-knee-raise': ['captains chair', 'knee raise', 'vertical leg raise', 'roman chair leg raise', 'lower abs'],
  'seated-cable-row': ['cable row', 'low row', 'close grip cable row', 'v bar row', 'back', 'mid back', 'middle back'],
  'cable-triceps-pushdown': ['rope pushdown', 'tricep pushdown', 'tricep pulldown', 'cable tricep extension', 'straight bar pushdown', 'arms', 'pushdown'],
  'dumbbell-lateral-raise': ['side raise', 'lateral raise', 'lat raise', 'side delts', 'delts'],
  'standing-calf-raise': ['calf machine', 'calf raise'],
  'hip-abduction-machine': ['abductor', 'outer thigh', 'leg abductor', 'thigh abductor'],
  'hip-adduction-machine': ['adductor', 'inner thigh', 'groin machine', 'leg adductor', 'thigh adductor'],
  'assisted-pull-up-machine': ['assisted pullup', 'gravitron', 'assisted chin up', 'banded pull ups'],
  'seated-dumbbell-shoulder-press': ['db press', 'shoulder press', 'dumbbell overhead press', 'standing dumbbell press', 'delts'],
  'overhead-press': ['ohp', 'military press', 'barbell shoulder press', 'strict press'],
  'conventional-deadlift': ['deadlift'],
  'romanian-deadlift': ['rdl', 'stiff leg deadlift', 'straight leg deadlift', 'sldl', 'hams'],
  'bench-press': ['flat bench', 'wide grip bench press', 'reverse grip bench press'],
  'bulgarian-split-squat': ['split squat', 'rear foot elevated'],
  'dumbbell-walking-lunge': ['lunges'],
  'treadmill-incline-walk': ['12-3-30', 'incline walk', 'incline walking'],
  'stair-climber': ['stairmaster', 'stepmill', 'stepper', 'stair stepper'],
  'stationary-bike': ['bike', 'cycling', 'spinning', 'peloton', 'indoor cycling', 'cycling machine'],
  'rowing-machine': ['rower', 'erg', 'row machine', 'indoor rower', 'concept 2', 'ergometer'],
  'leg-press': ['leg press machine', 'sled leg press', 'plate loaded leg press', 'vertical leg press'],
  'face-pull': ['rope face pull', 'rotator cuff'],
  'chest-supported-dumbbell-row': ['incline row', 'chest supported row', 'incline bench row', 'seal row'],
  'push-up': ['pushup', 'press up'],
  'pull-up': ['pullup', 'wide grip pull up', 'weighted pull up', 'back', 'muscle up'],
  'chin-up': ['chinup', 'underhand pull up'],
  'plank': ['front plank'],
  'dip': ['dips', 'parallel bar dip', 'tricep dip', 'weighted dips'],
  'dumbbell-overhead-triceps-extension': ['seated skull crusher', 'skull crusher seated with dumbbells', 'seated dumbbell skull crusher', 'seated triceps extension', 'seated dumbbell triceps extension', 'seated overhead triceps extension', 'overhead dumbbell extension', 'seated tricep extension', 'tricep extension', 'overhead extension'],
  'back-squat': ['low bar squat', 'box squat'],
  'barbell-row': ['bent over row', 'back'],
  'barbell-hip-thrust': ['barbell glute bridge', 'smith machine hip thrust', 'glutes', 'hip thrust'],
  'dumbbell-bench-press': ['dumbbell press', 'dumbbell chest press'],
  'incline-dumbbell-press': ['incline dumbbell bench', 'incline chest press', 'upper chest'],
  'one-arm-dumbbell-row': ['kroc row', 'renegade row'],
  'goblet-squat': ['sumo squat', 'plie squat'],
  'dumbbell-romanian-deadlift': ['dumbbell stiff leg deadlift'],
  'dumbbell-biceps-curl': ['curl', 'bicep curl', 'seated dumbbell curl', 'arms'],
  'dumbbell-shrug': ['traps'],
  'hack-squat': ['machine squat', 'squat machine'],
  'leg-extension': ['quad machine', 'seated leg extension'],
  'seated-leg-curl': ['leg curl machine', 'hamstring curl', 'hamstring machine', 'hams', 'leg curl'],
  'lying-leg-curl': ['prone leg curl', 'hamstring curl', 'hams', 'leg curl'],
  'machine-shoulder-press': ['shoulder press', 'overhead press machine', 'hammer strength shoulder press', 'iso lateral shoulder press', 'plate loaded shoulder press', 'machine military press', 'delts'],
  'cable-curl': ['straight bar cable curl'],
  'pallof-press': ['paloff press', 'anti rotation press'],
  'inverted-row': ['australian pull up', 'trx row', 'ring row'],
  'glute-bridge': ['hip bridge', 'single leg glute bridge', 'single leg hip thrust'],
  'bodyweight-squat': ['air squat'],
  'side-plank': ['side bridge'],
  'treadmill-walk': ['walking pad', 'threadmill'],
  'treadmill-run': ['treadmill running', 'treadmill jog'],
  'treadmill-intervals': ['hiit', 'sprints', 'interval run'],
  'elliptical': ['cross trainer', 'eliptical'],
  'ab-crunch-machine': ['abs', 'ab crunch'],
  'back-extension': ['back raises', 'reverse hyper'],
  'machine-row': ['seated machine row', 'row machine', 'low row machine', 'iso lateral row', 'plate loaded row', 'mid row machine', 'dy row', 'mid back', 'middle back'],
  'reverse-pec-deck': ['machine rear delt fly', 'rear delts'],
  'cable-crossover': ['chest fly', 'cable pec fly', 'high to low cable fly', 'high cable fly', 'seated cable fly', 'inner chest', 'high to low fly'],
  'leg-press-calf-raise': ['calf extension', 'seated calf press'],
  'machine-preacher-curl': ['arm curl'],
  'machine-triceps-extension': ['tricep press machine'],
  'dip-machine': ['tricep press', 'triceps press machine', 'machine tricep press'],
  'straight-arm-pulldown': ['lat prayer', 'straight arm pushdown'],
  'close-grip-lat-pulldown': ['triangle pulldown'],
  'cable-overhead-triceps-extension': ['tricep extension', 'katana extension'],
  'cable-woodchop': ['cable twist', 'cable rotation'],
  'machine-incline-chest-press': ['iso lateral incline press', 'plate loaded incline press', 'upper chest'],
  'trap-bar-deadlift': ['hex bar squat'],
  'barbell-shrug': ['traps', 'smith machine shrug'],
  'barbell-curl': ['curl'],
  'reverse-curl': ['ez bar reverse curl', 'dumbbell reverse curl'],
  'bent-over-rear-delt-fly': ['rear delts'],
  'dumbbell-wrist-curl': ['forearms', 'barbell wrist curl'],
  'crunch': ['ab crunches', 'abs', 'upper abs'],
  'lying-leg-raise': ['leg lifts', 'leg raise', 'lower abs', 'flutter kick', 'scissor kick'],
  'hanging-leg-raise': ['leg raise', 'leg raises', 'toes to bar', 'lower abs'],
  'decline-crunch': ['decline sit up'],
  'bicycle-crunch': ['cross body crunch'],
  'jump-rope': ['double unders'],
  'reverse-crunch': ['lower abs'],
  'incline-bench-press': ['upper chest'],
  'incline-dumbbell-fly': ['upper chest'],
  'smith-machine-incline-press': ['upper chest'],
  'decline-bench-press': ['lower chest'],
  'hammer-curl': ['arms', 'brachialis'],
  'seated-calf-raise': ['calf raise'],
  't-bar-row': ['meadows row'],
  'dumbbell-front-raise': ['cable front raise', 'plate front raise'],
  'push-press': ['dumbbell push press'],
  'dumbbell-pullover': ['barbell pullover'],
};
const TIMED = ['plank', 'side-plank', 'copenhagen-plank', 'farmers-carry', 'hollow-hold', 'mountain-climber'];
const LOADABLE = ['pull-up', 'chin-up', 'dip', 'hanging-leg-raise', 'back-extension', 'decline-crunch', 'crunch', 'sit-up', 'nordic-hamstring-curl', 'lateral-lunge']; // not bench-dip: added weight lands on the shoulder at the end of its range (source in its entry)
const INVERTED = ['assisted-pull-up-machine', 'assisted-dip-machine'];
const CARDIO2 = {
  'jump-rope': { mode: 'jumprope', intensity: 'vigorous', free: true, defaults: { minutes: 10 } },
  'outdoor-walk': { mode: 'treadmill', intensity: 'moderate', free: true, defaults: { minutes: 30, speedKmh: 5.5, incline: 0 } },
  'outdoor-run': { mode: 'treadmill', intensity: 'vigorous', free: true, defaults: { minutes: 25, speedKmh: 9, incline: 0 } },
  'outdoor-cycling': { mode: 'cycling', intensity: 'moderate', free: true, defaults: { minutes: 30 } },
  'air-bike': { mode: 'airbike', intensity: 'vigorous', defaults: { minutes: 15 } },
  'swimming': { mode: 'swim', intensity: 'moderate', free: true, defaults: { minutes: 30 } },
  'ski-erg': { mode: 'ski', intensity: 'vigorous', defaults: { minutes: 15 } },
};
const CARDIO = {
  'treadmill-walk': { mode: 'treadmill', intensity: 'moderate', defaults: { minutes: 25, speedKmh: 5.5, incline: 1 } },
  'treadmill-incline-walk': { mode: 'treadmill', intensity: 'moderate', defaults: { minutes: 25, speedKmh: 4.0, incline: 8 } },
  'treadmill-run': { mode: 'treadmill', intensity: 'vigorous', defaults: { minutes: 20, speedKmh: 9, incline: 1 } },
  'treadmill-intervals': { mode: 'treadmill', intensity: 'vigorous', defaults: { minutes: 20, speedKmh: 10, incline: 1 } },
  'stationary-bike': { mode: 'bike', intensity: 'moderate', defaults: { minutes: 25 } },
  'rowing-machine': { mode: 'rower', intensity: 'moderate', defaults: { minutes: 20 } },
  'stair-climber': { mode: 'stair', intensity: 'vigorous', defaults: { minutes: 15 } },
  'elliptical': { mode: 'elliptical', intensity: 'moderate', defaults: { minutes: 25 } },
};
const src2path = path.join(__dirname, 'exercises2.source.json');
const src2 = fs.existsSync(src2path) ? JSON.parse(fs.readFileSync(src2path, 'utf8')).exercises : [];
const batch2 = src2.map((e) => { const m = BATCH2[e.name]; if (!m) throw new Error('batch2: unknown name ' + e.name); return { ...e, id: m[0], img: m[1] }; });
for (const [name] of Object.entries(BATCH2)) if (src2.length && !src2.some((e) => e.name === name)) console.warn('batch2 missing:', name);
const src3path = path.join(__dirname, 'exercises3.source.json');
const src3 = fs.existsSync(src3path) ? JSON.parse(fs.readFileSync(src3path, 'utf8')).exercises : [];
const batch3 = src3.map((e) => { const m = BATCH3[e.name]; if (!m) throw new Error('batch3: unknown name ' + e.name); return { ...e, id: m[0], img: m[1] }; });
for (const [name] of Object.entries(BATCH3)) if (src3.length && !src3.some((e) => e.name === name)) console.warn('batch3 missing:', name);
const src4 = JSON.parse(fs.readFileSync(path.join(__dirname, 'exercises4.source.json'), 'utf8')).exercises;
const batch4 = src4.map((e) => { if (!(e.name in BATCH4)) throw new Error('batch4: unknown name ' + e.name); return { ...e, id: e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), img: BATCH4[e.name] }; });
for (const name of Object.keys(BATCH4)) if (!src4.some((e) => e.name === name)) console.warn('batch4 missing:', name);
const out = src.map((e) => ({ ...e, id: RENAME[e.id] || e.id, img: IMG[e.name] })).concat(batch2, batch3, batch4).map((e) => {
  const id = e.id; const img = e.img;
  if (img && !fs.existsSync(path.join(__dirname, '..', 'public', 'img', 'ex', img, '0.jpg'))) throw new Error('missing image dir ' + img);
  const o = { ...e, id, img: img || null };
  if (ALIASES[id]) o.aliases = [...new Set((o.aliases || []).concat(ALIASES[id]))];
  if (TIMED.includes(id)) o.timed = true;
  if (LOADABLE.includes(id)) o.loadable = true;
  if (INVERTED.includes(id)) o.inverted = true;
  // fixed-weight straight bar or EZ-bar: the engine rounds in whole-bar steps and draws no plates
  if (e.fixedBar) o.fixedBar = true; else delete o.fixedBar;
  if (CARDIO[id]) o.cardio = CARDIO[id];
  if (CARDIO2[id]) o.cardio = CARDIO2[id];
  if (id === 'hanging-leg-raise') o.repRange = o.repRange && o.repRange[0] ? o.repRange : [6, 12];
  o.loadType = e.equipment === 'cardio' ? 'cardio' : e.equipment;
  return o;
});
const ids = new Set(out.map((o) => o.id)); if (ids.size !== out.length) throw new Error('duplicate ids');
for (const id of [ALIASES, CARDIO, CARDIO2].flatMap(Object.keys).concat(TIMED, LOADABLE, INVERTED)) if (!ids.has(id)) throw new Error('map names an unknown id: ' + id);
// MET values for the extra cardio modes (2024 Adult Compendium; codes in tools/exercises2.source.json)
const metsSrc = fs.existsSync(src2path) ? JSON.parse(fs.readFileSync(src2path, 'utf8')).mets || {} : {};
const MODE_KEY = { jumprope: 'jumprope', swim: 'swimming', ski: 'skierg', airbike: 'airbike', cycling: 'cycling' };
const extraMets = {};
for (const [mode, key] of Object.entries(MODE_KEY)) { const m = metsSrc[key]; if (m && m.moderate && m.vigorous) extraMets[mode] = { moderate: m.moderate, vigorous: m.vigorous }; else if (src2.length) console.warn('no METs for', mode); }
const js = `/* Generated by tools/build-exercises.js — do not edit by hand.\n   Technique content compiled from ACE, Stronger By Science, Barbell Medicine, Barbell Logic and others (sources per entry).\n   Photos: free-exercise-db (public domain). */\nwindow.EXERCISES = ${JSON.stringify(out, null, 1)};\nwindow.EXTRA_METS = ${JSON.stringify(extraMets)};\n`;
fs.writeFileSync(path.join(__dirname, '..', 'public', 'js', 'data', 'exercises.js'), js);
console.log('wrote', out.length, 'exercises');
