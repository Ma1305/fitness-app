# Fitness app

Personal workout tracker: builds a program from your profile, plans every set from what you logged before, fits each day to what you trained lately, shows each exercise as an animated 3D figure, logs lifting, cardio and sports, and charts progress. Installable on the phone, works offline, syncs through Firebase.

## Layout

```
frontend/   static app (vanilla HTML/CSS/JS, no build step) + Firebase hosting config
```

A backend, if one is ever needed, goes in `backend/` beside it.

## Frontend

```
frontend/public/            what gets deployed
  js/engine.js              progression, set planning, program generation, cardio maths
  js/store.js               auth + Firestore data layer
  js/session.js             starting, changing, finishing and reopening a workout
  js/plan.js                a plan day as it is today, and a plan that learns from what you skip and swap
  js/ui.js, css/app.css     sheets, pages, keyboard handling, countdown; design tokens and components
  js/fig.js                 places the live 3D figure, list pictures, body coloured by muscle
  js/figure/                the 3D figure: rig, motion, equipment, one file of movements per group
  js/screens-*.js           Today, Workout, History, Progress, Exercises, More
  js/onboarding.js          first run and profile editing
  js/custom.js              your own exercises
  js/activities.js          sport logging and the sport-fatigue adjuster for the next lift
  js/routines.js            warm-up routines attached to gym sessions
  js/data/exercises.js      generated exercise library (do not edit by hand)
  js/data/evidence.js       sources behind the numbers
  js/data/activities.js     sports: Compendium METs, recovery hours, muscle load, sources
frontend/tools/             exercise source files, build and check scripts, 3D tools
frontend/firestore.rules    only the verified owner account can read or write
```

### Run locally

Against the real backend:

```bash
cd frontend && python3 -m http.server 5050 --directory public
```

Against the Firebase emulators (no real data touched; open the app with `?emu=1`):

```bash
cd frontend && firebase emulators:start --only hosting,auth,firestore --project personal-fa1bb
```

### Deploy

```bash
cd frontend && node tools/check.js && firebase deploy --only hosting,firestore:rules --project personal-fa1bb
```

Bump `VERSION` in `public/sw.js` with each deploy so installed phones refresh.

### Exercise library

Technique content lives in `tools/exercises*.source.json`; photo ids and app flags are mapped by name in `tools/build-exercises.js`.

```bash
cd frontend && node tools/build-exercises.js && node tools/check.js
```

Every exercise also needs a 3D movement and a list picture. How to write a movement is in `tools/figure/MOVES.md`; then:

```bash
cd frontend && node tools/figure/check-moves.mjs && node tools/build-figures.js <exercise-id>
```

Pictures in `img/` are cached on phones for a year: raise `V` in `js/fig.js` when existing figure pictures change.

Photos come from the public-domain free-exercise-db, the figure from the CC0 MakeHuman base mesh. See `public/CREDITS.md`.
