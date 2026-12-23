const test = require("node:test"), assert = require("node:assert/strict"), R = require("../public/js/routine.js"), E = require("../public/js/engine.js");
const tpl = { bench: { title: "Bench", type: "weight_reps" }, plank: { title: "Plank", type: "duration" }, dip: { title: "Dip", type: "bodyweight_reps" }, run: { title: "Running", type: "distance_duration" } };
const PLAN = () => ({ id: "r1", title: "Push", notes: "Go steady", exercises: [
  { exercise_template_id: "bench", supersets_id: 2, rest_seconds: "120", notes: "Elbows in", sets: [{ index: 0, type: "warmup", weight_kg: 40, reps: 10 }, { index: 1, type: "normal", weight_kg: 80, reps: 4 }, { index: 2, type: "normal", weight_kg: 70, reps: null, rep_range: { start: 6, end: 8 } }] },
  { exercise_template_id: "dip", supersets_id: 2, rest_seconds: null, sets: [{ index: 0, type: "normal", reps: 12 }] },
  { exercise_template_id: "plank", supersets_id: null, rest_seconds: 0, sets: [{ index: 0, type: "normal", duration_seconds: 60 }] }] });
const worker = async () => (await import("../src/worker.js")).rebuilt;

test("nothing changes until something is changed", async () => {
  const w = PLAN(), q = R.open(w, tpl), rebuilt = await worker(), out = rebuilt(R.pack(w, q));
  assert.deepEqual(R.changes(w, q, tpl), []); assert.equal(R.ready(q), true);
  assert.deepEqual(out.map(e => [e.superset_id, e.rest_seconds, e.notes]), [[2, 120, "Elbows in"], [2, null, null], [null, null, null]]);
  assert.deepEqual(out[0].sets[2].rep_range, { start: 6, end: 8 }); assert.equal(out[2].sets[0].duration_seconds, 60);
});
test("typing changes only that box, in either unit, and refuses nonsense", () => {
  const v = { type: "normal", weight_kg: 80, reps: 5 };
  assert.equal(R.type(v, "kg", "82,5"), true); assert.equal(v.weight_kg, 82.5);
  assert.equal(R.type(v, "kg", "185", true), true); assert.equal(R.show(v, "kg", true), "185");
  for (const x of ["-5", "abc", "1.5", "0", "99999"]) assert.equal(R.type(v, "reps", x), false); assert.equal(v.reps, 5);
  assert.equal(R.type(v, "reps", ""), true); assert.equal(v.reps, null);
  const run = {}; R.type(run, "km", "5.2"); R.type(run, "min", "27.5"); assert.deepEqual(run, { distance_meters: 5200, duration_seconds: 1650 }); assert.equal(R.say(run, "distance_duration"), "5.2 km, 27.5 minutes");
  const s = { v: { rep_range: { start: 6, end: 8 } } }; assert.equal(R.wrong(s), false); R.type(s.v, "lo", "9"); assert.equal(R.wrong(s), true);
});
test("changes are listed in plain words", () => {
  const w = PLAN(), q = R.open(w, tpl), [b, d] = q.ex; q.title = "Push A";
  R.type(b.sets[1].v, "kg", "82.5"); b.sets.push(R.newSet(b.sets[1].v)); b.sets.splice(0, 1); b.rest = 90;
  R.swap(d, "bench", "Bench", "weight_reps", 50); q.ex.splice(2, 1); q.ex.reverse();
  assert.deepEqual(R.changes(w, q, tpl), [["Push", ["Renamed to Push A"]], ["Bench", ["Replaces Dip", "1 set of 50 kg × 12 reps"]], ["Bench", ["Set 1: 80 kg × 4 reps becomes 82.5 kg × 4 reps", "Set 3 added: 82.5 kg × 4 reps", "1 set removed", "Rest timer 2:00 becomes 1:30"]], ["Plank", ["Removed"]], ["Order", ["Exercises moved"]]]);
});
test("a superset left with one exercise stops being one", async () => {
  const w = PLAN(), q = R.open(w, tpl), rebuilt = await worker(); q.ex.splice(1, 1); assert.deepEqual(rebuilt(R.pack(w, q)).map(e => e.superset_id), [null, null]);
});
test("a top set stays with its set", () => {
  const w = PLAN(), q = R.open(w, tpl), tops = { bench: 0, other: 1 }, go = () => R.moveTops(tops, w, q, E.topKey);
  assert.deepEqual(go(), tops);
  q.ex.reverse(); q.ex[2].sets.unshift(R.newSet({ type: "normal", weight_kg: 60, reps: 5 })); assert.deepEqual(go(), { bench: 1, other: 1 });
  q.ex[2].sets.splice(2, 1); assert.deepEqual(go(), { other: 1 });
});
