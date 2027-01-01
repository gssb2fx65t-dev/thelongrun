# Working on The Long Run

- Work arrives as change requests: a plan change or a feature. A plan change edits `src/plan.js` only.
- Edit `src/`, run `python3 build.py`, then `node tests/app.test.js`. Commit `src/` and `index.html` together.
- Some tests assert mileage and sessions from the December 2026 weeks. Update them when those weeks change.
- `main` is live on the owner's phone. Work on a branch, and merge only when the owner says so.
- An instruction for a single run goes in its `note`. It should make sense on its own and stay short; `effort` is only for how hard. A session with several parts uses `workout`.
- `GOAL` in `src/plan.js` is the season shown on both screens. Keep every week since `GOAL.start` in `PLAN`, or the season chart loses its past.
- Training decisions are made elsewhere. Ask if a request is unclear; don't fill gaps in the plan.
- Exercise ids are the keys for logged weights. Renaming an exercise keeps its id; a new movement gets a new one.
- User data lives only in the phone's localStorage (`longrun-1`). Never change its shape without migrating it, and keep the site address the same.
- `migrate()` reads the previous app's `r26_` keys on first launch. Remove it only once the owner confirms their data came over.
- This repository is public. Weight, height and age are entered on the phone and stored there; never put them in code or tests. Keep health details and reasons for plan changes out of code, comments and commit messages.
- Strava is the record of runs. The app keeps two past weeks; don't add run history.
- Check buttons stay at least 40px across, visibly, not just in tap area. Smaller ones failed in use.
