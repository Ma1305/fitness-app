# Fitness app

Personal workout tracker: generates a program from your profile, recommends loads from your logged sets, logs lifting and cardio, and charts progress. Installable PWA, works offline, syncs through Firebase.

## Layout

```
frontend/   static app (vanilla HTML/CSS/JS, no build step) + Firebase hosting config
```

A backend, if one is ever needed, goes in `backend/` beside it.

## Frontend

```
frontend/public/           what gets deployed
  js/engine.js             recommendations, progression, program generation, cardio maths
  js/store.js              auth + Firestore data layer
  js/screens-*.js          Today, Workout, Progress/History, Library, More
  js/activities.js         sport logging and the sport-fatigue adjuster for the next lift
  js/routines.js           warm-up routines attached to gym sessions (round counter, timed hold)
  js/data/exercises.js     generated exercise library (do not edit by hand)
  js/data/evidence.js      sources shown under More → Evidence
  js/data/activities.js    sports: Compendium METs, recovery hours, muscle load, sources
frontend/tools/            exercise source JSON and the build/check scripts
frontend/firestore.rules   only the verified owner account can read or write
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
cd frontend && firebase deploy --only hosting,firestore:rules --project personal-fa1bb
```

Bump `VERSION` in `public/sw.js` with each deploy so installed phones refresh.

### Exercise library

Technique content lives in `tools/exercises*.source.json`; photo ids and app flags are mapped by name in `tools/build-exercises.js`.

```bash
cd frontend && node tools/build-exercises.js && node tools/check.js
```

Photos come from the public-domain free-exercise-db. See `public/CREDITS.md`.

### Adding a sport

Add a record to `public/js/data/activities.js`: `id`, `name`, `aliases`, one-line `summary`, `variants` (each with `mets` and `code` from the Compendium of Physical Activities, plus `recoveryHours`), `load` keyed by the muscle groups in `Engine.MUSCLE_GROUPS` (0 to 1, zeros omitted), a `loadNote` that says how solid the evidence is, and `sources`. Put the evidence in the "Sports and other activities" section of `evidence.js`. No other code changes are needed; the logging sheet, history and the fatigue adjuster read the data file.
