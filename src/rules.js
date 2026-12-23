// RULES. Comfort score, dew-point long run distance, fuel targets.

const pick = (v, steps, last) => { for (const [max, out] of steps) if (v <= max) return out; return last; };

function precipOf(code) {
  if ([56, 57, 66, 67].includes(code)) return 'ice';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ((code >= 51 && code <= 65) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 95) return 'thunder';
  return '';
}
function skyLabel(code) {
  if (code <= 3) return ['Clear', 'Mostly clear', 'Partly cloudy', 'Overcast'][code];
  if (code === 45 || code === 48) return 'Fog';
  return {ice: 'Freezing rain', snow: 'Snow', rain: code <= 55 ? 'Drizzle' : code >= 80 ? 'Showers' : 'Rain', thunder: 'Thunderstorm'}[precipOf(code)] || 'Mixed';
}
function heatIndex(T, R) {
  if (T < 80) return T;
  return -42.379 + 2.04901523*T + 10.14333127*R - 0.22475541*T*R - 0.00683783*T*T - 0.05481717*R*R
    + 0.00122874*T*T*R + 0.00085282*T*R*R - 0.00000199*T*T*R*R;
}
function windChill(T, W) {
  if (T > 50 || W < 3) return T;
  return 35.74 + 0.6215*T - 35.75*Math.pow(W, 0.16) + 0.4275*T*Math.pow(W, 0.16);
}
const feelsLike = o => o.temp > 70 ? heatIndex(o.temp, o.rh) : o.temp < 50 ? windChill(o.temp, o.wind) : o.temp;

function tempScore(e) {
  if (e > 65) return pick(e, [[70, 9], [75, 7.5], [80, 5.5], [87, 3.5], [93, 2]], 1);
  if (e >= 52) return 10;
  return e >= 48 ? 9 : e >= 42 ? 8 : e >= 36 ? 6.5 : e >= 30 ? 5 : e >= 22 ? 3 : e >= 14 ? 1.5 : 1;
}
const dewScore = d => pick(d, [[54, 10], [58, 7.5], [62, 5.5], [66, 3.5], [70, 2]], 1);
function sunScore(h, cloudy, m) {
  if (cloudy) return 8;
  if (h <= 7 && (m === 12 || m === 1)) return 6;
  if (h <= 7 && (m === 11 || m === 2)) return 7;
  if (h < 6 || h >= 20) return 10;
  if (h < 7 || h >= 19) return 9;
  if (h < 8 || h >= 18) return 7.5;
  if (h < 9 || h >= 17) return 6;
  if (h < 10 || h >= 16) return 5;
  if (h < 11 || h >= 15) return 4;
  return 3;
}
function windScore(W, T) {
  if (T > 70) return W < 2 ? 5 : W < 8 ? 8 : W < 15 ? 9 : 7;
  return W < 5 ? 10 : W < 10 ? 8 : W < 15 ? 6 : W < 20 ? 4 : 2;
}
function skyScore(T, p, m) {
  let s = 7;
  if (p === 'ice') s = 1;
  else if (p === 'thunder') s = 2;
  else if (p === 'snow') s = T < 28 ? 2 : 3;
  else if (p === 'rain') s = T > 65 ? 7.5 : T > 55 ? 5.5 : T > 45 ? 3.5 : 2;
  const winter = m === 12 || m <= 2;
  if (winter && T < 32) s = Math.min(s, 4);
  else if (winter && T < 38) s = Math.min(s, 6);
  if ((m === 11 || m === 3) && T < 32) s = Math.min(s, 5);
  if ((m === 12 || m === 1) && T < 35) s = Math.max(1, s - 1);
  return s;
}
// How temperature and dew point feel together.
function effortScore(T, d) {
  if (T < 45) return 10;
  if (T < 55) return pick(d, [[50, 10], [55, 9], [60, 8]], 7);
  if (T <= 65) return pick(d, [[50, 10], [54, 9], [58, 8], [62, 7]], 5.5);
  if (T <= 72) return pick(d, [[50, 9], [54, 8], [58, 6.5], [62, 5], [66, 3]], 2);
  if (T <= 80) return pick(d, [[50, 8], [54, 6.5], [58, 5], [62, 3.5], [66, 2]], 1);
  return pick(d, [[54, 5], [60, 3], [65, 2]], 1);
}
// Conditions bad enough to cap the score whatever else is true.
function hazard(o, chill) {
  if (o.precip === 'ice') return [1, 'Freezing rain. Footing is dangerous.'];
  if (o.precip === 'thunder') return [1, 'Thunderstorm. Don’t run outside.'];
  if (chill <= 15) return [3, 'Wind chill of 15° or below.'];
  if (o.precip === 'rain' && o.temp < 50) return [3, 'Cold rain. Hypothermia risk.'];
  if (o.precip === 'snow' && o.temp < 50) return [3, 'Snow. Poor footing.'];
  if (o.dew >= 65 && o.temp >= 80) return [3, 'High heat and humidity. Hard to cool down.'];
  return null;
}
// o: {temp, dew, rh, wind, hour, month, cloudy, precip}
function comfort(o) {
  const chill = windChill(o.temp, o.wind), e = o.temp > 70 ? heatIndex(o.temp, o.rh) : o.temp < 50 ? chill : o.temp;
  let s = effortScore(o.temp, o.dew)*.25 + dewScore(o.dew)*.15 + tempScore(e)*.15
    + sunScore(o.hour, o.cloudy, o.month)*.15 + windScore(o.wind, o.temp)*.10 + skyScore(o.temp, o.precip, o.month)*.20;
  s = Math.max(1, Math.min(10, s));
  const h = hazard(o, chill);
  if (h) s = Math.min(s, h[0]);
  return {score: Math.round(s*10)/10, warn: h ? h[1] : ''};
}

const WINDOWS = [
  {name: 'early morning', time: '5–8am', hours: [5, 6, 7]},
  {name: 'mid-morning', time: '8–11am', hours: [8, 9, 10]},
  {name: 'midday', time: '11am–2pm', hours: [11, 12, 13]},
  {name: 'afternoon', time: '2–5pm', hours: [14, 15, 16]},
  {name: 'evening', time: '5–9pm', hours: [17, 18, 19, 20]}
];
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
// Best window in a day's hourly list. Hours before `from` are already gone.
function bestWindow(hours, from = 0) {
  let best = null;
  for (const w of WINDOWS) {
    const hs = hours.filter(h => w.hours.includes(h.hour) && h.hour >= from);
    if (!hs.length) continue;
    const avg = mean(hs.map(h => h.score));
    if (!best || avg > best.avg) best = {...w, avg, score: Math.round(avg*10)/10, temp: Math.round(mean(hs.map(h => h.temp))),
      wind: Math.round(mean(hs.map(h => h.wind))), sky: hs[Math.floor(hs.length/2)].sky, warn: (hs.find(h => h.warn) || {}).warn || ''};
  }
  return best;
}

// Long run distance by 6am dew point. Below 70° time on feet is held; above it, time is cut.
function dewDistance(mi, dew) {
  const ratio = dew < 55 ? 1 : dew < 60 ? .98 : dew < 65 ? .95 : dew < 70 ? .89 : dew < 73 ? .72 : .44;
  return Math.round(mi*ratio*2)/2;
}

// Fuel. body is {lb, inches, age}, entered on the phone and never kept in this code.
// Without it the loading and long run days are still known, but not the calories.
function fuelWeek(runs, lifts, body) {
  const b = body || {lb: 0, inches: 0, age: 0}, kg = b.lb*0.45359237, base = (10*kg + 6.25*b.inches*2.54 - 5*b.age + 5)*1.2;
  const mi = d => runs[d] ? runs[d].mi : 0, raw = {}, cal = {};
  let long = null;
  for (const d of DAYS) {
    raw[d] = base + 0.9*kg*1.609344*mi(d) + (lifts[d] ? 150 : 0);
    if (mi(d) > (long ? mi(long) : 0)) long = d;
  }
  if (!long) return null;
  const load = DAYS[(DAYS.indexOf(long) + 6) % 7];
  if (!body) return {long, load, cal: null};
  const shift = .15*(raw[long] - base);
  const band = mean(DAYS.filter(d => d !== long && d !== load).map(d => raw[d]));
  for (const d of DAYS) cal[d] = Math.max(2200, d === long ? raw[long] - shift : d === load ? raw[load] + shift : band);
  return {long, load, cal};
}
