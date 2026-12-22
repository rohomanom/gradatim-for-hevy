/* node --test */
const test = require("node:test"), assert = require("node:assert");
const E = require("../public/js/engine.js"), Sample = require("./sample.js"), Split = require("../public/js/split.js");
const now = new Date(2026, 11, 22, 17, 0).getTime(), D = Sample(now), tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t]));
const days = D.routines.map(r => ({ id: r.id, name: r.title, routines: [r.id] }));
const go = (feel = {}, pick) => { const rec = E.recovery(D.workouts, tpl, feel, now); return { rec, s: E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days, rec, pick, now }) }; };
const say = (m, v, feel = {}) => ({ ...feel, [m]: E.answer(feel[m], v, E.recovery(D.workouts, tpl, feel, now)[m].estimate, now) });

test("suggests the longest-left day that is ready", () => { const { s } = go(); assert.equal(s.kind, "go"); assert.equal(s.at.day.name, "Pull Day"); });
test("yesterday's muscles are not ready", () => assert.ok(go().rec.Chest.pct < E.READY));
test("a sore back moves the suggestion on", () => { const { s } = go(say("Back", "sore")); assert.notEqual(s.at.day.name, "Pull Day"); assert.match(s.why, /Pull Day is due first/); });
test("everything sore means rest", () => { let f = {}; E.MUSCLES.forEach(m => f = say(m, "sore", f)); assert.equal(go(f).s.kind, "rest"); });
test("answers learn once a day and undo cleanly", () => {
  const a = E.answer(null, "sore", 100, now), b = E.answer(a, "sore", 100, now), c = E.answer(a, null, 100, now), d = E.answer(a, "sore", 100, now + 864e5);
  assert.equal(a.f, 1.15); assert.equal(b.f, 1.15); assert.equal(c.f, 1); assert.ok(d.f > 1.3);
});
test("yesterday's answer no longer overrides", () => { const f = { Back: E.answer(null, "sore", 100, now - 864e5) }; assert.equal(E.recovery(D.workouts, tpl, f, now).Back.said, undefined); });
test("your pick wins, and says what isn't ready", () => { const { s } = go({}, "r-push"); assert.equal(s.kind, "pick"); assert.match(s.why, /Still recovering/); });
test("trimming fits the time and keeps main lifts", () => {
  const p = E.pace(D.workouts);
  D.routines.forEach(r => [30, 40, 60].forEach(m => { const f = E.fit(r, m, p); assert.ok(f.minutes <= m, r.title + " " + m + " got " + f.minutes); assert.ok(f.keep[0].main && f.keep[1].main); f.keep.forEach(k => assert.ok(k.sets >= 2)); assert.equal(f.keep.length + f.dropped.length, r.exercises.length); }));
  const f = E.fit(D.routines[0], 5, p); assert.ok(f.over);
});
test("targets are sensible", () => D.routines.forEach(r => r.exercises.forEach(e => { const { rec } = go(), t = E.target(e, D.workouts, tpl, rec); assert.ok(t.reps >= 1 && t.reps < 25); assert.ok(Math.abs(t.weight - t.last.weight) <= 5); })));
test("a tired muscle is never told to go up", () => { const { rec } = go(); const t = E.target(D.routines[0].exercises[0], D.workouts, tpl, rec); assert.ok(t.go <= 0); });
test("empty account doesn't break", () => { const rec = E.recovery([], tpl, {}, now); assert.equal(rec.Chest.pct, 100); assert.equal(E.suggest({ workouts: [], routines: [], tpl, days: [], rec, now }).kind, "none"); assert.equal(E.streak([], now), 0); assert.equal(E.pace([]), 3); });
test("split changes are dated", () => { let l = [{ d: "2026-01-01", days: [1] }]; l = E.changeSplit(l, [2], now); assert.deepEqual(E.splitAt(l, "2026-05-01"), [1]); assert.deepEqual(E.splitAt(l, "2026-12-22"), [2]); l = E.changeSplit(l, [3], now); assert.equal(l.length, 2); });
test("print the sample day", () => { const { s, rec } = go(); console.log(s.why, Object.fromEntries(E.MUSCLES.map(m => [m, rec[m].pct])), "pace", E.pace(D.workouts), "streak", E.streak(D.workouts, now), "pbs", E.bests(E.lifts(D.workouts)).length); const r = D.routines[3]; console.log(E.fit(r, 0, E.pace(D.workouts)).full, r.exercises.map(e => { const t = E.target(e, D.workouts, tpl, rec); return [e.title, t.go, t.weight, t.reps, t.why, t.last.weight + "x" + t.last.reps].join(" | "); })); });
test("pounds are spotted, kilos are left alone", () => { assert.equal(E.looksLikePounds(D.workouts), false); const lb = JSON.parse(JSON.stringify(D.workouts)); lb.forEach(w => w.exercises.forEach(e => e.sets.forEach(s => { if (s.weight_kg) s.weight_kg = Math.round(s.weight_kg / 2.5) * 5 / 2.20462; }))); assert.equal(E.looksLikePounds(lb), true); });

const lift = (sets, ago = 7, id = "bench", title = "Bench Press (Barbell)") => ({ id: "x" + ago, title: "T", start_time: new Date(now - ago * 864e5).toISOString(), end_time: new Date(now - ago * 864e5 + 36e5).toISOString(), exercises: [{ title, exercise_template_id: id, sets: sets.map(([w, reps, rpe]) => ({ type: "normal", weight_kg: w, reps, rpe })) }] });
const advise = (sets, range, prev) => E.target({ title: "Bench Press (Barbell)", exercise_template_id: "bench", sets: [{ type: "normal", range }] }, [lift(sets), ...(prev ? [lift(prev, 14)] : [])], tpl, null);
test("RPE decides go up, stay or go down", () => {
  const a = advise([[60, 8], [60, 8, 7.5]]); assert.equal(a.go, 1); assert.equal(a.weight, 62.5);
  const b = advise([[60, 8], [60, 7, 9]]); assert.equal(b.go, 0); assert.equal(b.weight, 60); assert.equal(b.reps, 8);
  const c = advise([[60, 6], [60, 4, 10]]); assert.equal(c.go, -1); assert.equal(c.weight, 57.5);
  assert.equal(advise([[60, 5], [60, 4, 7]]).go, 0);
});
test("a rep range from the routine is used", () => {
  assert.equal(advise([[60, 9], [60, 9, 7]], [8, 12]).go, 0);
  const t = advise([[60, 12], [60, 12, 8]], [8, 12]); assert.equal(t.go, 1); assert.equal(t.reps, 8);
  assert.equal(advise([[60, 5], [60, 5]], [3, 5]).go, 1); assert.equal(advise([[60, 5], [60, 5]]).go, 0);
});
test("swaps match the muscle, closest first, and skip what's already planned", () => {
  const s = E.swaps(D.routines[0].exercises[0], D.workouts, tpl, ["incline"]);
  assert.ok(s.length >= 3 && s.every(x => tpl[x.id].primary_muscle_group === "chest" && x.id !== "bench" && x.id !== "incline")); assert.ok(s.slice(0, 2).every(x => x.same)); assert.equal(s[s.length - 1].id, "fly");
  assert.ok(!E.swaps({ exercise_template_id: "pulldown" }, D.workouts, tpl).some(x => x.id === "run")); assert.deepEqual(E.swaps({ exercise_template_id: "gone" }, D.workouts, tpl), []);
});
test("history handles bodyweight, assisted and repeated exercises", () => {
  const w = [lift([[60, 10]], 2), lift([[50, 10]], 40), lift([[null, 8], [null, 11]], 3, "pullup", "Pull Up"), lift([[20, 8], [15, 6]], 4, "assist", "Pull Up (Assisted)")], twice = lift([[60, 5]], 1); twice.exercises.push(...lift([[80, 5]], 1).exercises);
  const H = E.history([...w, twice]); assert.equal(H.pullup.points[0].v, 11); assert.ok(H.pullup.bw); assert.equal(H.assist.points[0].v, 15); assert.equal(H.bench.points.length, 3); assert.equal(H.bench.points[2].sets.length, 2);
  const f = E.form(H.bench, now); assert.equal(f.cur, 93.3); assert.ok(Math.abs(f.by - 26.6) < 0.1);
});
test("levels follow bodyweight, and only main lifts count to the score", () => {
  const b = E.level("Bench Press (Barbell)", 100, 80); assert.equal(b.name, "Intermediate"); assert.equal(b.pct, 50); assert.ok(b.main); assert.equal(E.level("Bench Press (Barbell)", 200, 80).i, 4);
  assert.equal(E.level("Bicep Curl (Dumbbell)", 16, 80).main, false); assert.equal(E.level("Bench Press (Barbell)", 100, null), null); assert.equal(E.level("Pull Up (Assisted)", 20, 80), null);
});
test("personal bests only look backwards", () => {
  const a = lift([[60, 8]], 20), b = lift([[65, 8]], 10), c = lift([[70, 8]], 1), P = E.pbs(b, [a, b, c], () => true);
  assert.deepEqual(P.map(p => p.kind).sort(), ["e1rm", "session", "volume", "weight"]); assert.equal(P.find(p => p.kind === "weight").was, 60); assert.deepEqual(E.pbs(a, [a, b, c], () => true), []);
});
test("a copy of a planned exercise under another id is not offered", () => {
  const more = { ...tpl, copy: { ...tpl.incline, id: "copy", title: "Incline bench press - dumbbell" } }, ids = s => s.map(x => x.id);
  assert.ok(!ids(E.swaps(D.routines[0].exercises[0], D.workouts, more, ["incline"])).includes("copy"));
  D.routines.forEach(r => { const plan = r.exercises.map(e => e.exercise_template_id); r.exercises.forEach(e => assert.ok(!ids(E.swaps(e, D.workouts, tpl, plan)).some(x => plan.includes(x)))); });
});

test("default recovery hours: 56 changes nothing, longer slows, one muscle can differ", () => {
  const at = h => E.recovery(D.workouts, tpl, {}, now, h), base = E.recovery(D.workouts, tpl, {}, now), slow = at({ all: 112, by: {} }), own = at({ all: 56, by: { Chest: 112 } });
  assert.deepEqual(at({ all: 56, by: {} }), base);
  const m = E.MUSCLES.find(k => base[k].pct < 100);
  assert.ok(Math.abs(slow[m].pct - base[m].pct / 2) <= 1);
  assert.equal(own.Chest.pct, slow.Chest.pct); assert.equal(own.Back.pct, base.Back.pct);
});
test("the hours shown are when a 10-set muscle turns ready", () => {
  const T = { x: { id: "x", primary_muscle_group: "chest" } }, w = h => [{ start_time: new Date(now - h * 36e5 - 36e5).toISOString(), end_time: new Date(now - h * 36e5).toISOString(), exercises: [{ exercise_template_id: "x", sets: Array(10).fill({ type: "normal", reps: 8 }) }] }];
  for (const all of [24, 56, 96]) { assert.ok(E.recovery(w(all + 1), T, {}, now, { all, by: {} }).Chest.pct >= E.READY); assert.ok(E.recovery(w(all - 2), T, {}, now, { all, by: {} }).Chest.pct < E.READY); }
});
test("bad saved hours are dropped", () => assert.deepEqual(E.cleanHours({ all: "x", by: { Chest: 9999, Back: 72, Nope: 48 } }), { all: 56, by: { Back: 72 } }));
