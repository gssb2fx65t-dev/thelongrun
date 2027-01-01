// APP. State, screens, editing.

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PLACES = [
  {name: 'Marblehead', lat: 42.5002, lon: -70.8591},
  {name: 'Boston', lat: 42.3601, lon: -71.0512},
  {name: 'Plymouth NH', lat: 43.7573, lon: -71.6884}
];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const num = n => String(Math.round(n*100)/100);

// ── Dates: plain YYYY-MM-DD strings, so no time zone can shift them ──
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const addDays = (s, n) => new Date(Date.parse(s + 'T12:00Z') + n*864e5).toISOString().slice(0, 10);
const dayIdx = s => (new Date(s + 'T12:00Z').getUTCDay() + 6) % 7;
const monday = s => addDays(s, -dayIdx(s));
const show = s => new Date(s + 'T12:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});

// ── Saved data ──
// done:    {date: {run, lift}}
// edits:   {monday: {runs, base}}   base is the plan as it was when the edit was made
// body:    {lb, inches, age} or null, for calorie targets
// weights: {exercise: [{date, sets} | {week, one}]}   `one` is a single number from the old app
const KEY = 'longrun-1', WX = 'longrun-weather';
let S = {done: {}, edits: {}, weights: {}, place: 0, body: null};
let saveFailed = false;
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch (e) { saveFailed = true; }
  $('#problem').hidden = !saveFailed;
}
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s);
const cleanNum = v => { const m = String(v == null ? '' : v).replace(',', '.').match(/\d*\.?\d*/); return m && /\d/.test(m[0]) ? m[0] : ''; };
// A note dropped from the plan. Weeks edited before then still carry it.
const RETIRED = 'Record HR, no cap';
function cleanRun(r) {
  const mi = Number(obj(r).mi);
  if (!(mi > 0 && mi < 200)) return null;
  const o = {mi};
  if (Array.isArray(r.push) && r.push.length === 3) o.push = r.push.map(Number);
  if (Number(r.strides) > 0) o.strides = Number(r.strides);
  if (typeof obj(r.workout).name === 'string') {
    o.workout = {};
    for (const k of ['name', 'warm', 'main', 'between', 'cool']) if (typeof r.workout[k] === 'string') o.workout[k] = r.workout[k];
  }
  if (typeof r.effort === 'string' && r.effort !== RETIRED) o.effort = r.effort;
  if (r.long) o.long = true;
  if (typeof r.note === 'string' && r.note) o.note = r.note;
  if (o.note || o.workout) o.noteFor = Number(r.noteFor) || mi;
  return o;
}
// One fixed text form of a week's runs, for telling whether two weeks are the same.
const sign = runs => JSON.stringify(DAYS.map(d => cleanRun(runs[d])));
function cleanBody(v) {
  const lb = Number(obj(v).lb), inches = Number(obj(v).inches), age = Number(obj(v).age);
  return lb >= 60 && lb <= 600 && inches >= 36 && inches <= 96 && age >= 13 && age <= 110 ? {lb, inches, age} : null;
}
// Everything loaded or restored passes through here, so a damaged file cannot break the app.
function clean(d) {
  d = obj(d);
  const out = {done: {}, edits: {}, weights: {}, place: PLACES[d.place] ? Number(d.place) : 0, body: cleanBody(d.body)};
  for (const [k, v] of Object.entries(obj(d.done))) if (isDate(k)) {
    const c = {}; if (obj(v).run) c.run = true; if (obj(v).lift) c.lift = true;
    if (c.run || c.lift) out.done[k] = c;
  }
  for (const [k, v] of Object.entries(obj(d.edits))) if (isDate(k) && v && v.runs) {
    const runs = {}; for (const day of DAYS) { const r = cleanRun(v.runs[day]); if (r) runs[day] = r; }
    out.edits[k] = {runs, base: String(v.base || '').split(`,"effort":"${RETIRED}"`).join('')};
  }
  for (const [k, v] of Object.entries(obj(d.weights))) if (/^\w+$/.test(k) && Array.isArray(v)) {
    const list = v.map(e => isDate(obj(e).date) && Array.isArray(e.sets) ? {date: e.date, sets: e.sets.map(cleanNum)}
      : isDate(obj(e).week) && cleanNum(e.one) ? {week: e.week, one: cleanNum(e.one)} : null).filter(Boolean);
    if (list.length) out.weights[k] = list;
  }
  return out;
}

// ── First launch: bring data over from the previous app (left in place, not deleted) ──
function migrate() {
  const old = k => obj(read('r26_' + k)), at = i => addDays('2026-03-02', i*7);
  const ok = i => /^\d+$/.test(i), recent = addDays(monday(today()), -14);
  const out = {done: {}, edits: {}, weights: {}, place: 0};
  for (const [src, field] of [[old('completed'), 'run'], [old('strDone'), 'lift']])
    for (const i in src) if (ok(i) && at(i) >= recent) DAYS.forEach((d, n) => {
      if (obj(src[i])[d]) { const k = addDays(at(i), n); (out.done[k] = out.done[k] || {})[field] = true; }
    });
  const locked = old('locked'), over = old('overrides');
  for (const i of new Set([...Object.keys(locked), ...Object.keys(over)])) {
    if (!ok(i) || at(i) < recent || !PLAN[at(i)]) continue;
    const plan = PLAN[at(i)].runs, vals = {...obj(locked[i]), ...obj(over[i])}, runs = clone(plan);
    const changed = DAYS.filter(d => d in vals && Number(vals[d] || 0) !== (plan[d] ? plan[d].mi : 0));
    const spare = changed.filter(d => plan[d]);          // planned runs that are no longer where they were
    for (const d of changed) delete runs[d];
    const later = [];
    for (const d of changed) {
      const mi = Number(vals[d]);
      if (!(mi > 0)) continue;
      const from = spare.findIndex(x => plan[x].mi === mi);   // same distance on another day: it was moved
      if (from >= 0) runs[d] = clone(plan[spare.splice(from, 1)[0]]); else later.push([d, mi]);
    }
    for (const [d, mi] of later) runs[d] = {...(spare.includes(d) ? clone(plan[d]) : {}), mi};
    if (changed.length) out.edits[at(i)] = {runs, base: sign(plan)};
  }
  const w = old('strWeights');
  for (const id in w) for (const i in obj(w[id])) if (ok(i) && cleanNum(w[id][i]))
    (out.weights[id] = out.weights[id] || []).push({week: at(i), one: cleanNum(w[id][i])});
  return out;
}

// ── Weeks ──
function week(start) {
  const p = PLAN[start] || {label: '', lifts: {}, runs: {}}, e = S.edits[start];
  return {start, label: p.label, deload: p.deload, lifts: p.lifts, plan: p.runs, runs: e ? e.runs : p.runs,
    edited: !!e, changed: !!e && e.base !== sign(p.runs)};
}
const total = w => Math.round(DAYS.reduce((t, d) => t + (w.runs[d] ? w.runs[d].mi : 0), 0)*10)/10;
const isDone = (date, what) => !!(S.done[date] && S.done[date][what]);
const doneMiles = w => Math.round(DAYS.reduce((t, d, i) => t + (w.runs[d] && isDone(addDays(w.start, i), 'run') ? w.runs[d].mi : 0), 0)*10)/10;
function session(date) {
  const w = week(monday(date)), l = LIFTS[w.lifts[DAYS[dayIdx(date)]]];
  if (!l || !w.deload) return l;
  return {title: l.title + ', deload', mins: Math.round(l.mins*.6), ex: l.ex.map(e => ({...e, sets: Math.max(2, Math.ceil(e.sets/2))}))};
}
// What the run is, in words. Push segments follow the distance if it was edited.
function detail(r) {
  if (r.workout) return r.workout.name;
  if (r.push) {
    const [a, b] = r.push, cool = Math.round((r.mi - a - b)*10)/10;
    return cool >= 0 ? `${num(a)} easy, ${num(b)} push${cool ? `, ${num(cool)} easy` : ''}` : `${num(b)} push, shortened run`;
  }
  return r.strides ? `${r.strides} × 20s strides` : r.long ? 'Long run' : 'Easy';
}

// An instruction for one run. Shown in full on the day and in the day sheet; the week list says it's there.
function noteBox(r) {
  const w = r.workout, off = r.noteFor && r.mi !== r.noteFor ? `<span class="sub">Written for ${num(r.noteFor)} mi.</span>` : '';
  const part = (label, text, sub) => text ? `<div><dt>${label}</dt><dd>${text.split(', ').map(t => `<span>${esc(t)}</span>`).join(', ')}${sub ? `<small>${esc(sub)}</small>` : ''}</dd></div>` : '';
  return (w && w.main ? `<dl class="parts">${part('Warm up', w.warm)}${part('Main', w.main, w.between)}${part('Cool down', w.cool)}</dl>` : '')
    + (r.note || off ? `<p class="advice">${esc(r.note || '')}${off}</p>` : '');
}

// ── Editing ──
let undoState = null, undoTimer = 0;
function change(message, fn) {
  undoState = JSON.stringify({edits: S.edits, done: S.done});
  fn(); save(); render(); toast(message, true);
}
function toast(message, undo) {
  clearTimeout(undoTimer);
  // Inside the open sheet if there is one: a modal dialog blocks everything behind it.
  (sheet.open ? sheet : document.body).append($('#toast'));
  $('#toast').innerHTML = `<span>${esc(message)}</span>${undo ? '<button data-do="undo">Undo</button>' : ''}`;
  $('#toast').hidden = false;
  undoTimer = setTimeout(() => { $('#toast').hidden = true; }, 7000);
}
function setRuns(start, runs) {
  const plan = week(start).plan;
  if (sign(runs) === sign(plan)) delete S.edits[start];
  else S.edits[start] = {runs, base: S.edits[start] ? S.edits[start].base : sign(plan)};
}
function moveRun(from, to) {
  const start = monday(from), runs = clone(week(start).runs), a = DAYS[dayIdx(from)], b = DAYS[dayIdx(to)];
  const swapped = !!runs[b], ra = runs[a], rb = runs[b], da = isDone(from, 'run'), db = isDone(to, 'run');
  change(swapped ? `Swapped ${SHORT[dayIdx(from)]} and ${SHORT[dayIdx(to)]}` : `Moved to ${LONG[dayIdx(to)]}`, () => {
    runs[b] = ra; if (rb) runs[a] = rb; else delete runs[a];
    setRuns(start, runs); setDone(to, 'run', da); setDone(from, 'run', db);
  });
}
function setDone(date, what, on) {
  const d = {...S.done[date]};
  if (on) d[what] = true; else delete d[what];
  if (d.run || d.lift) S.done[date] = d; else delete S.done[date];
}
function setMiles(date, mi, message) {
  const start = monday(date), d = DAYS[dayIdx(date)], runs = clone(week(start).runs);
  change(message || `${SHORT[dayIdx(date)]} is now ${num(mi)} mi`, () => {
    if (mi > 0) runs[d] = {...runs[d], mi}; else { delete runs[d]; setDone(date, 'run', false); }
    setRuns(start, runs);
  });
}

// ── Weights ──
const entry = (id, date) => (S.weights[id] || []).find(e => e.date === date);
function lastTime(id, date) {
  let best = null;
  for (const e of S.weights[id] || []) {
    const at = e.date || e.week;
    if ((e.date ? at < date : at <= date) && (e.one || e.sets.some(Boolean)) && (!best || at >= (best.date || best.week))) best = e;
  }
  return best;
}
function setWeight(id, date, i, sets, value) {
  const list = S.weights[id] = S.weights[id] || [];
  let e = entry(id, date);
  if (!e) list.push(e = {date, sets: []});
  while (e.sets.length < sets) e.sets.push('');
  e.sets[i] = cleanNum(value);
  if (!e.sets.some(Boolean)) list.splice(list.indexOf(e), 1);
  if (!list.length) delete S.weights[id];
  save();
}
const lastText = e => e.one ? `Week of ${show(e.week)}: ${esc(e.one)} lb` : `${show(e.date)}: ${e.sets.map(s => esc(s) || '–').join(', ')} lb`;
const guide = (e, i) => !e ? '' : e.one || e.sets[i] || e.sets.filter(Boolean).pop() || '';

// ── Weather ──
let wx = {}, loading = {}, failed = {};
function parseWeather(j) {
  const obs = (h, i, time) => {
    const code = i == null ? h.weather_code : h.weather_code[i], g = k => Math.round(i == null ? h[k] : h[k][i]);
    const o = {date: time.slice(0, 10), hour: +time.slice(11, 13), month: +time.slice(5, 7), temp: g('temperature_2m'), dew: g('dew_point_2m'),
      rh: g('relative_humidity_2m'), wind: g('wind_speed_10m'), cloudy: code >= 2, precip: precipOf(code), sky: skyLabel(code)};
    return {...o, ...comfort(o), feels: Math.round(feelsLike(o))};
  };
  return {at: Date.now(), now: obs(j.current, null, j.current.time), hours: j.hourly.time.map((t, i) => obs(j.hourly, i, t))};
}
async function loadWeather(force) {
  const p = S.place;
  if (loading[p] || (!force && wx[p] && Date.now() - wx[p].at < 30*6e4)) return;
  loading[p] = true; if (force) refreshWeather();
  const fields = 'temperature_2m,relative_humidity_2m,dew_point_2m,wind_speed_10m,weather_code';
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${PLACES[p].lat}&longitude=${PLACES[p].lon}&current=${fields}&hourly=${fields}`
      + '&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=7');
    if (!r.ok) throw new Error(r.status);
    wx[p] = parseWeather(await r.json()); failed[p] = false;
    try { localStorage.setItem(WX, JSON.stringify(wx)); } catch (e) { /* only a cache */ }
  } catch (e) { failed[p] = true; }
  loading[p] = false; refreshWeather();
}
// Never redraw while something is being typed.
const refreshWeather = () => { if (!route().startsWith('lift/') && !document.activeElement.matches('#main input')) render(); };
const hoursOn = date => wx[S.place] ? wx[S.place].hours.filter(h => h.date === date) : [];
const best = date => bestWindow(hoursOn(date), date === today() ? new Date().getHours() : 0);
const age = () => { const m = Math.round((Date.now() - wx[S.place].at)/6e4); return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m/60)} hr ago` : `${Math.round(m/1440)} days ago`; };
function dewAdvice(date, r) {
  if (!r.long) return '';
  const at = d => { const h = hoursOn(d).find(x => x.hour === 6); return h && h.dew; };
  const dew = at(date), mi = dew == null ? r.mi : dewDistance(r.mi, dew);
  if (mi === r.mi) return '';
  // The other day to consider: the next one, or Saturday for a Sunday run, if it hasn't passed.
  const other = addDays(date, dayIdx(date) === 6 ? -1 : 1), od = other < today() ? null : at(other), alt = od == null ? 0 : dewDistance(r.mi, od);
  return `Dew point ${dew}°: run ${num(mi)} mi instead of ${num(r.mi)}.${dew >= 70 ? ' Above 70° you can’t cool down, so keep it short.' : ''}${alt > mi ? ` ${LONG[dayIdx(other)]} would allow ${num(alt)}.` : ''}`;
}

// ── Pieces of screens ──
const tick = (date, what, label) => `<button class="tick" data-do="tick" data-date="${date}" data-what="${what}" aria-pressed="${isDone(date, what)}" aria-label="${esc(label)} done"><span>✓</span></button>`;
const cals = (f, d) => f && f.cal ? (Math.round(f.cal[d]/50)*50).toLocaleString('en-US') + ' cal' : '';
function fuelNote(f, d) {
  const s = [cals(f, d), d === f.load ? 'loading day: carbs, low fat and fiber' : d === f.long ? 'eat more than usual' : ''].filter(Boolean).join(', ');
  return s[0] ? s[0].toUpperCase() + s.slice(1) : '';
}
// bars draws the miles as a bar and marks today, for This Week.
function rows(w, i, ticks, bars) {
  const d = DAYS[i], date = addDays(w.start, i), r = w.runs[d], l = session(date), b = ticks && r ? best(date) : null, f = fuelWeek(w.runs, w.lifts, S.body);
  const name = `<b class="day">${SHORT[i]}</b>`, extra = f && (d === f.load || d === f.long) ? (f.cal ? ', ' + cals(f, d) : d === f.load ? ', loading day' : '') : '';
  const dew = r ? dewAdvice(date, r) : '';
  const max = Math.max(8, ...DAYS.map(x => w.runs[x] ? w.runs[x].mi : 0)), cls = bars && date === today() ? ' today' : '';
  const miles = !r ? 'Rest' : bars ? `<i style="width:${Math.round(r.mi/max*130)}px"${isDone(date, 'run') ? ' class="did"' : ''}></i>${num(r.mi)}<span class="vh"> mi</span>` : num(r.mi) + ' mi';
  let h = '';
  if (r || !l) h += `<div class="row${r && l ? ' joined' : ''}${cls}"><button class="main" data-do="open" data-date="${date}">${name}<span class="grow"><span class="${r ? 'what' : 'what dim'}">${miles}</span>`
    + (r ? `<span class="sub">${esc(detail(r))}${extra}${r.note || r.workout ? ' <span class="hasnote">+ note</span>' : ''}</span>` : '') + (dew ? `<span class="sub warn">${esc(dew)}</span>` : '')
    + `</span>${b ? `<span class="score${b.score < 5.5 ? ' warn' : ''}">${b.score.toFixed(1)}</span>` : ''}</button>${r && ticks ? tick(date, 'run', LONG[i] + ' run') : ''}</div>`;
  if (l) h += `<div class="row${cls}"><a class="main" href="#lift/${date}">${r ? '<b class="day"></b>' : name}<span class="grow"><span class="what lift">${esc(l.title)} ›</span>`
    + (r && !bars ? '' : `<span class="sub">${l.mins} min${r ? '' : extra}</span>`) + `</span></a>${ticks ? tick(date, 'lift', LONG[i] + ' lift') : ''}</div>`;
  return h;
}
const notice = w => (w.changed ? `<div class="notice"><p><b>The plan changed for this week.</b> You’re seeing your own edits.</p><div><button data-do="keep" data-week="${w.start}">Keep mine</button><button data-do="reset" data-week="${w.start}">Use new plan</button></div></div>`
  : w.edited ? `<div class="notice slim"><p>You’ve changed this week.</p><button data-do="reset" data-week="${w.start}">Back to plan</button></div>` : '');

const exCount = l => l.ex.length ? `${l.ex.length} exercises` : 'Exercises to come';

// ── The season: weeks from GOAL.start to the race ──
const daysTo = (date, from) => Math.round((Date.parse(date) - Date.parse(from))/864e5);
const SEASON = daysTo(monday(GOAL.race), GOAL.start)/7 + 1;
const seasonWeek = () => daysTo(monday(today()), GOAL.start)/7 + 1;
const startsOn = () => 'Starts ' + (daysTo(GOAL.start, today()) < 7 ? LONG[dayIdx(GOAL.start)] : show(GOAL.start));
// Whole weeks until the race, then days for the last two weeks. Nothing once it has passed.
function countdown(from) {
  const d = daysTo(GOAL.race, from);
  return d < 0 ? '' : d === 0 ? 'Race day' : d < 14 ? `${d} day${d === 1 ? '' : 's'} to go` : `${Math.floor(d/7)} weeks to go`;
}
// One bar per week for the whole season. Past weeks stay; weeks without runs yet are a dash.
function seasonChart() {
  const n = seasonWeek(), w = week(monday(today())), mi = total(w), all = Array.from({length: SEASON}, (_, i) => total(week(addDays(GOAL.start, i*7))));
  const top = Math.max(...all, 1), at = i => (i + .5)/SEASON*100;
  const words = n < 1 ? [startsOn()] : n <= SEASON ? [`Week ${n} of ${SEASON}`, [w.label, mi ? num(mi) + ' miles' : ''].filter(Boolean).join(', ')] : [];
  return `<div class="season"><h2>${esc(GOAL.name)}</h2><p class="dim">${[...words, countdown(today())].filter(Boolean).map(x => `<span>${esc(x)}.</span>`).join(' ')}</p>
    <div class="weeks" role="img" aria-label="Planned miles for each week of the season">${all.map((m, i) => { const race = i === SEASON - 1;
      return `<i class="${i + 1 < n ? 'did' : i + 1 === n ? 'now' : race ? 'race' : m ? '' : 'tbd'}" style="height:${race ? 96 : m ? Math.round(m/top*86) : 4}px"></i>`; }).join('')}</div>
    <div class="marks"><span>${show(GOAL.start)}</span>${GOAL.races.map(([d, name]) => `<span style="left:${at(daysTo(monday(d), GOAL.start)/7)}%">${show(d)} ${esc(name)}</span>`).join('')}<span>${show(GOAL.race)}</span></div></div>`;
}

// ── This Week ──
function conditions() {
  const b = best(today());
  let t, sub = PLACES[S.place].name;
  if (b) { t = `Best: ${b.name}, ${b.time}`; sub = `${b.temp}°, ${b.sky.toLowerCase()}, wind ${b.wind} mph`; }
  else if (wx[S.place] && hoursOn(today()).length) t = 'No daytime hours left today';
  else t = failed[S.place] ? 'Weather couldn’t load' : 'Loading weather…';
  const old = wx[S.place] && Date.now() - wx[S.place].at > 36e5*3 ? `<span class="sub warn">Updated ${age()}</span>` : '';
  return `<a class="cond" href="#weather"><span class="grow"><b>${esc(t)}</b><span class="sub">${esc(sub)}</span>${b ? `<span class="sub">${PLACES[S.place].name}</span>` : ''}${b && b.warn ? `<span class="sub warn">${esc(b.warn)}</span>` : ''}${old}</span>${b ? `<span class="big-score">${b.score.toFixed(1)}</span>` : ''}<span class="dim">›</span></a>`;
}
function weekScreen() {
  const t = today(), i = dayIdx(t), w = week(monday(t)), d = DAYS[i], r = w.runs[d], l = session(t), f = fuelWeek(w.runs, w.lifts, S.body);
  const dew = r ? dewAdvice(t, r) : '', n = seasonWeek();
  return `<a class="road" href="#plan"><span><b>${esc(GOAL.name)}</b><span class="dim">${n < 1 ? startsOn() : countdown(t)}</span></span><i style="--w:${Math.min(1, Math.max(0, n/SEASON))*100}%"></i></a>
    <header class="top"><h1>${LONG[i].slice(0, 3)}, ${show(t)}</h1><button data-do="open" data-date="${t}">${r ? 'Move or edit' : 'Add a run'}</button></header>
    <div class="hero"><div class="huge${r ? '' : ' word'}">${r ? `${num(r.mi)}<small>mi</small>` : l ? 'No run' : 'Rest'}</div></div>
    ${r ? `<p class="lead">${esc(detail(r))}${r.effort ? '. ' + esc(r.effort) : ''}</p>${noteBox(r)}` : ''}${dew ? `<p class="advice">${esc(dew)}</p>` : ''}
    ${l ? `<div class="row todaylift"><a class="main" href="#lift/${t}"><span class="grow"><span class="what lift">${esc(l.title)} ›</span><span class="sub">${exCount(l)}, ${l.mins} min</span></span></a></div>` : ''}
    ${conditions()}${f && fuelNote(f, d) ? `<p class="fuel">${fuelNote(f, d)}</p>` : ''}${f && !f.cal ? '<a class="setup" href="#plan" data-do="setup">Set up calorie targets ›</a>' : ''}
    <div class="weekhead"><h2>This week</h2><span class="dim">${num(doneMiles(w))} of ${num(total(w))} mi</span></div>
    ${notice(w)}<section>${DAYS.map((_, k) => rows(w, k, true, true)).join('')}</section>`;
}

// ── Plan ──
let openWeek = '', showPast = false;
function planScreen() {
  const now = monday(today()), starts = Object.keys(PLAN).filter(s => s >= addDays(now, -14)).sort();
  if (!starts.includes(now)) starts.push(now);
  starts.sort();
  const lifts = n => `${n} lift${n === 1 ? '' : 's'}`;
  const item = s => {
    const w = week(s), mi = total(w), n = DAYS.filter(d => w.lifts[d]).length, long = Math.max(0, ...DAYS.map(d => w.runs[d] ? w.runs[d].mi : 0)), race = DAYS.some(d => w.runs[d] && w.runs[d].mi === long && !w.runs[d].long && w.runs[d].workout), on = openWeek === s;
    const tag = [s === now ? 'This week' : '', w.label, mi && n ? lifts(n) : '', w.changed ? 'plan changed' : w.edited ? 'edited' : ''].filter(Boolean).join(', ');
    return `<div class="wk"><button class="main" data-do="week" data-week="${s}" aria-expanded="${on}"><span class="grow"><span class="what">${show(s)}</span><span class="sub${w.changed ? ' warn' : ''}">${esc(tag || (mi ? '' : 'Runs not planned yet'))}</span></span><span class="miles">${mi ? `<b>${num(mi)} mi</b><span class="sub">${race ? 'longest' : 'long run'} ${num(long)}</span>` : `<span class="sub">${n ? lifts(n) : 'Nothing planned'}</span>`}</span></button>${on ? `<div class="days">${notice(w)}${DAYS.map((_, i) => rows(w, i, s < now)).join('')}</div>` : ''}</div>`;
  };
  const past = starts.filter(s => s < now), rest = starts.filter(s => s >= now);
  return `<header class="top"><h1>Plan</h1>${past.length ? `<button data-do="past" aria-expanded="${showPast}">${showPast ? 'Hide' : 'Show'} last two weeks</button>` : ''}</header>
    ${seasonChart()}
    ${showPast ? past.map(item).join('') + '<div class="divide"></div>' : ''}${rest.map(item).join('')}
    <h2>Links</h2>${LINKS.map(([n, u]) => `<a class="link" href="${u}" target="_blank" rel="noopener">${n}<span class="dim">›</span></a>`).join('')}
    <h2 id="body">Calorie targets</h2><p class="dim">These stay on this phone. Fill in all four to see daily calories.</p>
    <div class="sets body">${[['lb', 'Weight, lb', S.body && S.body.lb], ['ft', 'Height, ft', S.body && Math.floor(S.body.inches/12)], ['in', 'in', S.body && num(S.body.inches % 12)], ['age', 'Age', S.body && S.body.age]]
      .map(([k, n, v]) => `<label>${n}<input type="text" inputmode="decimal" autocomplete="off" maxlength="5" data-body="${k}" value="${v == null ? '' : esc(v)}"></label>`).join('')}</div><p class="sub" id="bodynote" role="status"></p>
    <h2>Your data</h2><p class="dim">Weights, check-offs and edits are saved only on this phone.</p>
    <div class="pair"><button data-do="backup">Back up</button><label class="btn">Restore<input type="file" id="restore" accept=".json,application/json"></label></div>`;
}

// ── Workout ──
function liftScreen(date) {
  const l = isDate(date) && session(date);
  if (!l) return '<header class="top"><a href="#week">‹ This Week</a></header><h1>No lift on this day</h1>';
  return `<header class="top"><a href="#week" data-do="back">‹ Back</a></header><h1>${esc(l.title)}</h1><p class="dim">${LONG[dayIdx(date)]}, ${show(date)}. ${exCount(l)}, about ${l.mins} min</p>
    ${l.ex.map(e => {
      const last = e.bw ? null : lastTime(e.id, date), mine = entry(e.id, date);
      return `<div class="ex" data-ex="${e.id}" data-sets="${e.sets}"><div class="exhead"><h3>${esc(e.name)}</h3><b>${e.sets} × ${esc(e.reps)}</b></div>${e.note ? `<p class="sub">${esc(e.note)}</p>` : ''}`
        + (e.bw ? '' : `<div class="last"><span>${last ? lastText(last) : 'No weights logged yet'}</span>${last ? '<button data-do="same">Use these</button>' : ''}</div><div class="sets">`
          + Array.from({length: e.sets}, (_, i) => `<label>Set ${i + 1}<input type="text" inputmode="decimal" autocomplete="off" maxlength="6" aria-label="${esc(e.name)}, set ${i + 1}, pounds" data-i="${i}" placeholder="${esc(guide(last, i))}" value="${esc(mine ? mine.sets[i] || '' : '')}"></label>`).join('') + '</div>') + '</div>';
    }).join('')}
    <button class="finish" data-do="finish" data-date="${date}" aria-pressed="${isDone(date, 'lift')}">${isDone(date, 'lift') ? '✓ Lift done' : 'Mark lift done'}</button>`;
}

// ── Weather screen ──
function chart(date) {
  const hs = hoursOn(date).filter(h => h.hour >= 5 && h.hour <= 20), t = new Date().getHours();
  return `<div class="hours">${hs.map(h => `<div class="${date === today() && h.hour < t ? 'gone' : ''}"><i class="${h.score < 5.5 ? 'low' : ''}" style="height:${h.score*7}px"></i><span>${h.hour % 3 === 2 ? (h.hour > 12 ? h.hour - 12 + 'p' : h.hour + 'a') : ''}</span></div>`).join('')}</div>`;
}
let openDay = '';
function weatherScreen() {
  const w = wx[S.place], places = `<div class="places">${PLACES.map((p, i) => `<button data-do="place" data-i="${i}" aria-pressed="${i === S.place}">${p.name}</button>`).join('')}</div>`;
  const head = `<header class="top"><a href="#week" data-do="back">‹ Back</a><button data-do="refresh"${loading[S.place] ? ' disabled' : ''}>${loading[S.place] ? 'Updating…' : 'Refresh'}</button></header><h1>Weather</h1>${places}`;
  const err = failed[S.place] ? '<div class="notice"><p>The weather couldn’t be updated. Check your connection, then tap Refresh.</p></div>' : '';
  if (!w) return head + (err || '<p class="dim">Loading weather…</p>');
  const n = w.now, days = [...new Set(w.hours.map(h => h.date))].filter(d => d >= today());
  return head + err + `<div class="nowwx"><div><span class="huge">${n.temp}°</span></div><p><b>${n.sky}, feels like ${n.feels}°</b><br>Dew point ${n.dew}°, humidity ${n.rh}%<br>Wind ${n.wind} mph</p></div>
    <p class="lead">Running comfort: ${n.score.toFixed(1)} out of 10</p>${n.warn ? `<p class="advice">${esc(n.warn)}</p>` : ''}<p class="dim">Updated ${age()}</p>
    <h2>Next 7 days</h2>${days.map(d => { const b = best(d), on = openDay ? openDay === d : d === today(), ts = hoursOn(d).map(h => h.temp);
      return `<div class="wk"><button class="main" data-do="wxday" data-date="${d}" aria-expanded="${on}"><b class="day">${d === today() ? 'Today' : SHORT[dayIdx(d)]}</b><span class="grow"><span class="what">${b ? b.name[0].toUpperCase() + b.name.slice(1) + `, ${b.temp}°` : 'No daytime hours left'}</span><span class="sub">${b ? `${b.sky}, ` : ''}low ${Math.min(...ts)}°, high ${Math.max(...ts)}°</span>${b && b.warn ? `<span class="sub warn">${esc(b.warn)}</span>` : ''}</span>${b ? `<span class="score${b.score < 5.5 ? ' warn' : ''}">${b.score.toFixed(1)}</span>` : ''}</button>${on ? chart(d) : ''}</div>`; }).join('')}
    <p class="dim small">The time shown is each day’s best running window. Each bar is an hour’s comfort score, and the dashed line is a perfect 10. Rust bars are below 5.5.</p>`;
}

// ── Day sheet: move or edit ──
const sheet = $('#sheet');
let sheetDate = '';
function drawSheet() {
  const date = sheetDate, i = dayIdx(date), start = monday(date), w = week(start), r = w.runs[DAYS[i]];
  $('#sheetbody').innerHTML = `<header class="top"><h2 id="sheettitle">${LONG[i]}, ${show(date)}</h2><button data-do="close">Done</button></header>`
    + (r ? `<div class="stepper"><button data-do="less" aria-label="Half a mile less"${r.mi <= .5 ? ' disabled' : ''}>−</button><b>${num(r.mi)} mi</b><button data-do="more" aria-label="Half a mile more">+</button></div>
      <p class="mid">${esc(detail(r))}${r.effort ? '. ' + esc(r.effort) : ''}</p>${noteBox(r)}<h3>Move to</h3>
      <div class="move">${DAYS.map((d, n) => `<button data-do="move" data-to="${addDays(start, n)}"${n === i ? ' disabled' : ''} aria-label="${LONG[n]}${w.runs[d] ? ', swaps with ' + num(w.runs[d].mi) + ' miles' : ''}">${SHORT[n]}<span>${w.runs[d] ? num(w.runs[d].mi) : '–'}</span></button>`).join('')}</div>
      <p class="mid dim small">Moving to a day that has a run swaps the two.</p><button class="wide red" data-do="remove">Remove this run</button>`
      : `<p class="mid">No run planned.</p><button class="wide" data-do="add">Add a 3 mile run</button>`);
}

// ── Navigation ──
const route = () => location.hash.slice(1) || 'week';
let drawn = '';
function render() {
  const r = route(), main = $('#main');
  main.innerHTML = r === 'plan' ? planScreen() : r === 'weather' ? weatherScreen() : r.startsWith('lift/') ? liftScreen(r.slice(5)) : weekScreen();
  document.querySelectorAll('nav a').forEach(a => { const on = a.hash === '#' + r || (a.hash === '#week' && r !== 'plan'); a.toggleAttribute('aria-current', on); });
  if (drawn !== r) { scrollTo(0, 0); drawn = r; }
}
const ACTIONS = {
  tick(b) { setDone(b.dataset.date, b.dataset.what, !isDone(b.dataset.date, b.dataset.what)); save(); render(); },
  finish(b) { const on = !isDone(b.dataset.date, 'lift'); setDone(b.dataset.date, 'lift', on); save(); b.setAttribute('aria-pressed', on); b.textContent = on ? '✓ Lift done' : 'Mark lift done'; },
  open(b) { sheetDate = b.dataset.date; drawSheet(); sheet.showModal(); },
  close() { sheet.close(); },
  less() { step(-.5); }, more() { step(.5); },
  add() { setMiles(sheetDate, 3, 'Added 3 mi'); drawSheet(); },
  remove() { sheet.close(); setMiles(sheetDate, 0, 'Run removed'); },
  move(b) { sheet.close(); moveRun(sheetDate, b.dataset.to); },
  undo() { Object.assign(S, JSON.parse(undoState)); save(); render(); $('#toast').hidden = true; if (sheet.open) drawSheet(); },
  reset(b) { change('Back to the plan', () => { delete S.edits[b.dataset.week]; }); },
  keep(b) { S.edits[b.dataset.week].base = sign(week(b.dataset.week).plan); save(); render(); },
  week(b) { openWeek = openWeek === b.dataset.week ? '' : b.dataset.week; render(); },
  setup(b, e) { e.preventDefault(); location.hash = 'plan'; render(); $('#body').scrollIntoView(); },
  past() { showPast = !showPast; render(); },
  place(b) { S.place = +b.dataset.i; save(); render(); loadWeather(); },
  refresh() { loadWeather(true); },
  wxday(b) { openDay = b.getAttribute('aria-expanded') === 'true' ? 'none' : b.dataset.date; render(); },
  back(b, e) { if (history.length > 1) { e.preventDefault(); history.back(); } },
  same(b) {
    const ex = b.closest('.ex');
    ex.querySelectorAll('input').forEach((inp, i) => { inp.value = inp.placeholder; setWeight(ex.dataset.ex, route().slice(5), i, +ex.dataset.sets, inp.value); });
  },
  async backup() {
    const name = `long-run-backup-${today()}.json`, text = JSON.stringify({app: 'longrun', saved: today(), data: S}, null, 1);
    const file = new File([text], name, {type: 'application/json'});
    if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file]}); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  }
};
function setBody() {
  const box = k => cleanNum($(`[data-body=${k}]`).value), all = ['lb', 'ft', 'in', 'age'].map(box);
  const full = all.every(Boolean), body = full ? cleanBody({lb: all[0], inches: all[1]*12 + Number(all[2]), age: all[3]}) : null;
  if (body || all.every(v => !v)) { S.body = body; save(); }
  $('#bodynote').textContent = body ? 'Saved' : full ? 'Check these numbers' : '';
}
function step(by) { const r = week(monday(sheetDate)).runs[DAYS[dayIdx(sheetDate)]]; setMiles(sheetDate, Math.max(.5, r.mi + by)); drawSheet(); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (b) ACTIONS[b.dataset.do](b, e); else if (e.target === sheet) sheet.close();
});
document.addEventListener('input', e => {
  if (e.target.dataset.body) return setBody();
  const ex = e.target.closest('.ex');
  if (ex) setWeight(ex.dataset.ex, route().slice(5), +e.target.dataset.i, +ex.dataset.sets, e.target.value);
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'restore' || !e.target.files[0]) return;
  let j = null; try { j = JSON.parse(await e.target.files[0].text()); } catch (err) { /* handled below */ }
  if (!j || j.app !== 'longrun') { toast('That isn’t a Long Run backup file'); return; }
  if (!confirm(`Replace everything saved here with the backup from ${isDate(j.saved) ? show(j.saved) : 'this file'}?`)) { e.target.value = ''; return; }
  S = clean(j.data); save(); render(); toast('Backup restored');
});
sheet.addEventListener('close', () => document.body.append($('#toast')));
addEventListener('hashchange', render);

// ── Start, and keep the day and weather current while the app stays open ──
let shownDay = today();
function wake() {
  if (document.hidden) return;
  if (shownDay !== today()) { shownDay = today(); refreshWeather(); }
  loadWeather();
}
document.addEventListener('visibilitychange', wake);
setInterval(wake, 6e4);

const saved = read(KEY);
S = clean(saved || migrate());
const cutoff = addDays(monday(today()), -14);      // older runs live in Strava
for (const k in S.done) if (k < cutoff) delete S.done[k];
for (const k in S.edits) if (k < cutoff) delete S.edits[k];
const cached = read(WX);
if (cached) for (const k in cached) if (PLACES[k] && cached[k].hours && cached[k].now) wx[k] = cached[k];
save();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
render();
loadWeather();
