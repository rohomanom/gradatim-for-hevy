/* node --test */
const test = require("node:test"), assert = require("node:assert");
const E = require("../public/js/engine.js"), Sample = require("../public/js/sample.js");
const now = new Date(2026, 11, 22, 17, 0).getTime(), D = Sample(now), tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t]));
const days = E.suggestSplit(D.workouts, D.routines, tpl, now);
const go = (feel = {}, pick) => { const rec = E.recovery(D.workouts, tpl, feel, now); return { rec, s: E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days, rec, pick, now }) }; };
const say = (m, v, feel = {}) => ({ ...feel, [m]: E.answer(feel[m], v, E.recovery(D.workouts, tpl, feel, now)[m].estimate, now) });

test("split is worked out from routines", () => assert.equal(days.length, 4));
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
