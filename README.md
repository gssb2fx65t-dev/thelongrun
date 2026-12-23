# The Long Run

A running and lifting planner for one phone. GitHub Pages serves `index.html` from `main`.

- `src/plan.js`: the training plan. Plan changes go here.
- `src/rules.js`: comfort score, dew-point distances, fuel targets (body details are entered on the phone).
- `src/app.js`, `src/style.css`, `src/shell.html`: the app itself.
- `python3 build.py` joins them into `index.html`. Don't edit `index.html` by hand.
- `node tests/app.test.js` runs the browser checks (needs Playwright).
