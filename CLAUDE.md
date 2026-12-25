# Project rules

## Git
- One branch: `main`. Commit and push to it directly.
- Commit messages: one short, plain, imperative line (under 60 characters). No body, no bullet lists, no markdown.
- No trailers of any kind: no `Co-Authored-By`, no "Generated with", no tool attribution. The repo owner is the only author.
- Commit when a change is complete and working, not per edit.

## Layout
- `frontend/` is the static app. A backend, if added later, lives in `backend/` as a sibling.
- Keep Firebase config for hosting inside `frontend/`.

## Code
- Vanilla HTML/CSS/JS, no build step, no frameworks. Vendored libraries stay in `frontend/public/vendor/`.
- Comments only where the code is not self-explanatory (a non-obvious rule, a source for a number). No section banners for the sake of it, no restating what a line does.
- Numbers that drive recommendations (sets, rest, increments, MET values) live in `engine.js` defaults and must trace to a source in `js/data/evidence.js`.
- Exercise content is edited in `frontend/tools/*.source.json`, then rebuilt with `node tools/build-exercises.js && node tools/check.js`. Never hand-edit `js/data/exercises.js`.
- Every library exercise has a 3D movement in `public/js/figure/moves/` (format: `tools/figure/MOVES.md`) and a list picture from `tools/build-figures.js`.
- Styles come from the tokens and components in `css/app.css`; a screen's own file only holds its layout. New files the app loads go into `PRECACHE` in `public/sw.js`.
- Weights are stored in kg. Lifts are shown in the owner's unit, body weight always in kg. Firestore rejects `undefined` and nested arrays.
- Today, the plan page and the workout that starts all take a day from `App.dayPlan` in `js/plan.js`, so what is shown is what starts.
- `node tools/check.js` must pass before a deploy.
- Bump `VERSION` in `public/sw.js` whenever deploying.

## Secrets
- Nothing secret belongs in the repo. The Firebase web config in `js/config.js` is a public identifier; data access is enforced by `firestore.rules`.
