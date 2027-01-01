// THE PLAN. A plan change request edits this file and nothing else.
//
// Weeks are keyed by their Monday. Each day can have a run, a lift, or both.
//   run(miles, {push:[warm,push,cool], strides:n, workout:{...}, effort:'...', long:true, note:'...'})
//   workout is a session that isn't warm, push, cool: {name, warm, main, between, cool}, in words.
//   Write main as '4 × ½ mi at RPE 8' or as a comma list. The tests check that it adds up to the miles.
//   effort is how hard (RPE 6–7). note is any instruction for that one run, in plain words.
//   lifts: day -> session name from LIFTS. deload:true halves the sets (never below 2).
// Exercise ids are the keys for logged weights. Same movement, same id, even if renamed.

// A note or workout remembers the distance it was written for, so the app can say so if the run is changed.
const run = (mi, extra) => ({mi, ...extra, ...(extra && (extra.note || extra.workout) ? {noteFor: mi} : {})});

const CORE_GYM = [
  {id: 'pallof', name: 'Pallof press', note: 'Cable', sets: 2, reps: '10–12/side'},
  {id: 'scmarch', name: 'Suitcase march in place', note: '1 DB, knees to hip height, straps if grip fails', sets: 2, reps: '30–40s/side'},
  {id: 'splank', name: 'Side plank + top-leg lift', note: 'Add reps first, then ankle weight', sets: 2, reps: '8–10/side', bw: true}
];
const LOWER_B = [
  {id: 'slrdl', name: 'Single-leg RDL', sets: 3, reps: '8/leg'},
  {id: 'latlunge', name: 'Lateral lunge', note: 'Goblet, one DB at the chest', sets: 3, reps: '8/leg'},
  {id: 'slhipthrust', name: 'Single-leg hip thrust', note: 'Shoulders on a bench, load on the working hip', sets: 3, reps: '10/leg'},
  {id: 'calfsl', name: 'Single-leg calf raise', note: 'Weak side first, match the strong side to it. 3s lowering.', sets: 3, reps: '8–10/leg'},
  {id: 'core', name: 'Core superset', note: 'Dead bug, side plank L/R, bird dog, SL glute bridge L/R', sets: 2, reps: '45s each', bw: true}
];
const BOX = {id: 'box', name: 'Box jump (step down)', sets: 3, reps: '5', bw: true};
const POGO = {id: 'pogo', name: 'Single-leg pogo hops', note: 'Low amplitude, fast off the floor', sets: 3, reps: '20–30s/leg', bw: true};

const LIFTS = {
  lowerA: {title: 'Lower A', mins: 59, ex: [
    {id: 'frsquat', name: 'Barbell front squat', sets: 4, reps: '6–8'},
    {id: 'rdl', name: 'Barbell Romanian deadlift', sets: 4, reps: '8–10'},
    {id: 'bulgarian', name: 'Bulgarian split squat', sets: 3, reps: '8/leg'},
    {id: 'calfseat', name: 'Seated calf raise', note: 'Knee bent', sets: 3, reps: '15'},
    ...CORE_GYM]},
  upperA: {title: 'Upper A', mins: 73, ex: [
    {id: 'ohp', name: 'Overhead press', sets: 4, reps: '6–8'},
    {id: 'row', name: 'Chest-supported row', sets: 4, reps: '8–10'},
    {id: 'dbbench', name: 'DB bench press', sets: 4, reps: '6–8'},
    {id: 'pulldown', name: 'Lat pulldown', sets: 4, reps: '8–10'},
    {id: 'curl', name: 'DB curl', note: 'Superset with the skullcrusher', sets: 2, reps: '10–12'},
    {id: 'triov', name: 'Skullcrusher', sets: 2, reps: '12–15'},
    {id: 'facepull', name: 'Face pull', note: 'Cable. Superset with the lateral raise', sets: 3, reps: '12–15'},
    {id: 'latraise', name: 'DB lateral raise', sets: 3, reps: '12–15'},
    ...CORE_GYM]},
  upperB: {title: 'Upper B', mins: 53, ex: [
    {id: 'dbrow', name: 'Single-arm DB row', sets: 3, reps: '8–10'},
    {id: 'incline', name: 'Incline DB press', sets: 3, reps: '8–10'},
    {id: 'latraise', name: 'DB lateral raise', sets: 3, reps: '12–15'},
    {id: 'hammer', name: 'Hammer curl', sets: 3, reps: '10–12'},
    {id: 'pushdown', name: 'Cable triceps pushdown', sets: 3, reps: '12–15'},
    ...CORE_GYM]},
  lowerB: {title: 'Lower B', mins: 50, ex: LOWER_B},                        // no jumps
  lowerBbox: {title: 'Lower B', mins: 55, ex: [BOX, ...LOWER_B]},           // box jump back
  lowerBfull: {title: 'Lower B', mins: 57, ex: [BOX, POGO, ...LOWER_B]},    // box jump and pogo
  strength: {title: 'Strength', mins: 45, ex: []},                          // placeholder, exercises to come
  strengthLight: {title: 'Strength, light', mins: 45, ex: []}               // placeholder, race week
};

const lifts3 = sun => ({tue: 'lowerA', fri: 'upperA', sun});
const PUSH = run(6, {push: [2, 2, 2], effort: 'RPE 6–7'});
const SLICK = 'Slick roads: 2 easy, 2 push at RPE 6–7, 2 easy instead.';
const LADDER = run(6, {effort: 'RPE 6–9', note: SLICK, workout: {name: 'Ladder',
  warm: '2 mi easy', main: '½ mi at RPE 6, ½ at 7, ½ at 8, ¼ at 9', between: '¼ mi jog between each', cool: '1½ mi easy'}});
const MILE_REPEATS = run(6, {effort: 'RPE 8', note: SLICK, workout: {name: 'Mile repeats',
  warm: '1½ mi easy', main: '2 × 1 mi hard', between: '1 mi easy between', cool: '1½ mi easy'}});
const hold = (sun, tue = PUSH) => ({label: 'Winter hold', lifts: lifts3(sun), runs: {
  tue,
  wed: run(4),
  thu: run(8, {strides: 6, note: 'Strides after mile 6, then easy to the finish. Skip them if roads aren’t dry.'}),
  sat: run(12, {long: true}),
  sun: run(4)}});
const HALF_MILES = run(6, {effort: 'RPE 8', note: SLICK, workout: {name: 'Half miles',
  warm: '2 mi easy', main: '4 × ½ mi at RPE 8', between: '¼ mi jog between each', cool: '1¼ mi easy'}});
const tempo = mi => run(mi, {note: 'Breakdown to come.', workout: {name: 'Tempo'}});
// Six days: easy Mon, Tue and Thu, speed Wed, tempo or easy Sat, long Sun. A number on Saturday is an easy run.
const six = (label, mon, tue, wed, thu, sat, sun) => ({label, lifts: {mon: 'strength', thu: 'strength'}, runs: {
  mon: run(mon), tue: run(tue), wed, thu: run(thu), sat: typeof sat === 'number' ? run(sat) : sat, sun: run(sun, {long: true})}});

const PLAN = {
  '2026-12-07': {label: 'Conversion', lifts: {mon: 'upperB', ...lifts3('lowerBfull')}, runs: {
    tue: run(8, {push: [2, 2, 4], effort: 'RPE 6–7'}), wed: run(5, {strides: 6}),
    thu: run(6, {strides: 6}), sat: run(15, {long: true}), sun: run(4)}},
  '2026-12-14': {label: 'Conversion', lifts: lifts3('lowerB'), runs: {
    tue: run(6, {push: [2, 2, 2], effort: 'RPE 6–7'}), wed: run(4, {strides: 6}),
    thu: run(6, {strides: 6}), sat: run(16, {long: true}), sun: run(4)}},
  '2026-12-21': {label: 'Winter hold', lifts: lifts3('lowerB'), runs: {
    tue: run(6, {push: [2, 2, 2], effort: 'RPE 6–7'}), wed: run(4, {strides: 6}),
    thu: run(6, {strides: 6}), sat: run(12, {long: true}), sun: run(4)}},
  '2026-12-28': hold('lowerB'),
  '2027-01-04': hold('lowerB', LADDER),
  '2027-01-11': hold('lowerB'),
  '2027-01-18': hold('lowerBbox', MILE_REPEATS),
  '2027-01-25': hold('lowerBfull'),
  '2027-02-01': {label: 'Transition, recovery', deload: true, lifts: lifts3('lowerBfull'), runs: {
    tue: run(5), wed: run(3), thu: run(5), sat: run(9, {long: true}), sun: run(3)}},
  '2027-02-08': six('Transition', 3, 5, HALF_MILES, 3, 4, 12),
  '2027-02-15': six('Transition', 3, 5, PUSH, 3, 5, 12),
  '2027-02-22': six('Base', 3, 5, LADDER, 3, tempo(5), 12),
  '2027-03-01': six('Base', 3, 5, PUSH, 3, tempo(5), 13),
  '2027-03-08': six('Base', 3, 6, MILE_REPEATS, 3, tempo(5), 13),
  '2027-03-15': six('Base, down week', 3, 3, PUSH, 3, 3, 10),
  '2027-03-22': six('Base', 3, 6, LADDER, 4, tempo(5), 13),
  '2027-03-29': six('Base', 3, 6, PUSH, 4, tempo(5), 14),
  '2027-04-05': six('Base', 4, 6, MILE_REPEATS, 4, tempo(5), 14),
  '2027-04-12': six('Base, down week', 3, 4, PUSH, 3, 3, 11),
  '2027-04-19': six('Base', 4, 6, LADDER, 4, tempo(5), 15),
  '2027-04-26': six('Base', 4, 7, PUSH, 4, tempo(5), 15),
  '2027-05-03': six('Base, taper', 4, 5, MILE_REPEATS, 3, tempo(4), 10),
  // The race isn't marked long: that turns on advice to shorten it in humid weather.
  '2027-05-10': {label: 'Base, race week', lifts: {mon: 'strengthLight'}, runs: {
    mon: run(3), tue: run(4), wed: run(4, {note: 'Easy, with a few short pickups.'}), thu: run(3),
    sat: run(13.1, {effort: 'Race effort', note: 'Hamilton, MA.', workout: {name: 'Barns & Blooms Half'}})}}
};

// The season shown on both screens. Week 1 starts on the Monday in start; races are marked under the chart.
// Keep every week since start in PLAN, so the chart stays whole.
const GOAL = {name: 'Road to Montréal', start: '2027-01-04', race: '2027-09-19', races: [['2027-05-15', 'half']]};

const LINKS = [
  ['Fuel Week', 'https://claude.ai/artifact/48rjTt4CLUPF2tZ8uPDSJV'],
  ['Twenty-Second Strides', 'https://claude.ai/artifact/MfSgi1DogCQ3rHZ5pK4ZEV'],
  ['Marathon Bucket List', 'https://claude.ai/artifact/Y98ZAmRJFbCSjPca3rpD9V']
];
