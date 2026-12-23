/* node --test */
const test = require("node:test"), assert = require("node:assert");
const E = require("../public/js/engine.js"), S = require("../public/js/split.js"), Sample = require("./sample.js");
const now = new Date(2026, 11, 22, 17, 0).getTime(), D = Sample(now), tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t]));
const named = title => S.guess({ title, exercises: [] }, tpl), ex = id => D.routines.find(r => r.id === id).exercises;

test("routine titles are matched to ready-made workouts", () => {
  Object.entries({ "Push Day A": "push", "PULL 2": "pull", "Legs (Quad)": "quads", "Leg day - hams": "hams", "Legs quad + ham": "legs", "Leg Day": "legs", "Upper Body": "upper", "Upper Push": "push", "Push/Pull": "upper", "Lower B": "lower", "Full-body": "full", "Chest and Triceps": "chest", "Back & Biceps": "back", "Arm blaster": "arms", "Hampton special": null, "Workout 1": null })
    .forEach(([t, id]) => assert.equal(named(t), id, t));
});
test("an unclear title falls back to the muscles", () => { assert.equal(S.guess({ title: "Workout A", exercises: ex("r-pull") }, tpl), "pull"); assert.equal(S.guess({ title: "Day 3", exercises: ex("r-legs") }, tpl), "legs"); });
test("setup starts from the routines in use", () => {
  assert.deepEqual(S.start(D.workouts, D.routines, tpl, now).map(d => [d.id, d.routines]), [["push", ["r-push"]], ["pull", ["r-pull"]], ["legs", ["r-legs"]], ["upper", ["r-upper"]]]);
  const old = { id: "r-old", title: "Arms 2024", exercises: [] };
  assert.ok(!S.start(D.workouts, [...D.routines, old], tpl, now).some(d => d.id === "arms"));
  assert.deepEqual(S.start([], [], tpl, now), []);
});
test("linking a routine moves it, and linking again removes it", () => {
  let d = [{ id: "a", routines: ["x"] }, { id: "b", routines: [] }];
  d = S.link(d, "b", "x"); assert.deepEqual(d.map(q => q.routines), [[], ["x"]]);
  d = S.link(d, "b", "x"); assert.deepEqual(d.map(q => q.routines), [[], []]);
});
test("saved and pasted workouts are cleaned, old ones carried over", () => {
  const [a, b] = S.clean([{ id: "d1", name: "Push", routine: "r1" }, { id: "x", icon: "constructor", color: "red;}", routines: ["r1", "r2"] }, null, { id: "d1" }]);
  assert.deepEqual(a.routines, ["r1"]); assert.deepEqual([b.icon, b.color, b.routines], ["db", "#7cc4ff", ["r2"]]);
  assert.equal(S.clean(Array.from({ length: 20 }, (_, i) => ({ id: i + 1 }))).length, 8); assert.deepEqual(S.clean("no"), []);
});
test("a workout with two routines takes turns", () => {
  const twin = { ...D.routines.find(r => r.id === "r-pull"), id: "r-pull2", title: "Pull B" }, routines = [...D.routines, twin], rec = E.recovery(D.workouts, tpl, {}, now);
  const go = ws => E.suggest({ workouts: ws, routines, tpl, days: [{ id: "pull", name: "Pull", routines: ["r-pull", "r-pull2"] }], rec, now }).at;
  assert.equal(go(D.workouts).routine.id, "r-pull2"); assert.equal(go(D.workouts).ago, 7);
  const last = D.workouts.find(w => w.routine_id === "r-pull");
  assert.equal(go([...D.workouts, { ...last, id: "n", routine_id: "r-pull2", title: "Pull B", start_time: new Date(now - 2 * 864e5).toISOString(), end_time: new Date(now - 2 * 864e5 + 36e5).toISOString() }]).routine.id, "r-pull");
});

/* ---------- a routine for a workout that has none ---------- */
const day = (id, name = id) => ({ id, name, routines: [] });
test("a recent workout by that name is found, unless it's already a routine", () => {
  const w = (title, ago, routine_id = null) => ({ id: title + ago, title, routine_id, start_time: new Date(now - ago * 864e5).toISOString(), end_time: new Date(now - ago * 864e5 + 36e5).toISOString(), exercises: [{ title: "Bench", exercise_template_id: "bench", sets: [{ type: "normal", weight_kg: 60, reps: 8 }] }] });
  const ws = [w("Evening push", 5), w("Push", 9), w("Pull", 2)], pick = (d, l = ws, r = [], o) => (S.recent(d, l, r, o, now) || {}).id;
  assert.equal(pick(day("push", "Push")), "Push9"); assert.equal(pick(day("push", "Push"), [ws[0]]), "Evening push5"); assert.equal(pick(day("legs", "Legs")), undefined);
  assert.equal(pick(day("push", "Push"), [w("Push", 91)]), undefined); assert.equal(pick(day("push", "Push"), [w("Push", 3, "r1")], [{ id: "r1", title: "Chest day", exercises: [] }]), undefined);
  assert.equal(pick(day("push", "Push"), [ws[1]], [{ id: "r2", title: "push", exercises: [] }]), undefined); assert.equal(pick(day("c1", "Push B"), [w("Push A", 3)], [], ["Push A"]), undefined);
  assert.deepEqual(S.fromWorkout(ws[1]), [{ id: "bench", title: "Bench", sets: [{ type: "normal", weight_kg: 60, reps: 8 }] }]);
});
test("a suggestion prefers exercises already done, never repeats one, and starts from the last sets", () => {
  const s = S.suggest(day("push", "Push"), D.workouts, tpl), first = s.list.map(l => l[0]);
  assert.deepEqual(first.slice(0, 5), ["bench", "ohp", "pushdown", "lateral", "incline"]); assert.equal(new Set(first).size, first.length); assert.ok(s.known);
  assert.ok(S.setsFor("bench", 0, D.workouts, tpl).every(q => q.weight_kg > 0 && q.reps > 0)); assert.deepEqual(S.setsFor("fly", 3, D.workouts, tpl).map(q => [q.weight_kg, q.reps]), [[null, 12], [null, 12], [null, 12]]);
  assert.equal(S.suggest(day("c9", "Hotel day"), [], tpl).known, false); assert.equal(S.suggest(day("c9", "Push B"), [], tpl).key, "push"); assert.deepEqual(S.suggest(day("push"), [], {}).list, []);
  S.READY_MADE.forEach(p => assert.ok(S.PLANS[p.id], p.id));
});
test("workouts that stand in for routines stay until each is saved", () => {
  const H = require("../public/js/hevy.js"), at = n => new Date(now - n * 864e5).toISOString(), w = (title, n) => ({ id: title + n, title, start_time: at(n), end_time: at(n), exercises: [{ exercise_template_id: "bench", sets: [] }] });
  const d = { workouts: [w("Push", 1), w("Push", 8), w("Pull", 2), w("Pull", 9)], routines: [] }, ids = o => o.routines.map(r => r.id);
  const a = H.withRepeats(d, [], now); assert.deepEqual([ids(a), a.repeats], [["t:push", "t:pull"], true]);
  const b = H.withRepeats({ ...a, routines: [{ id: "r1", title: "Push", exercises: [] }, ...a.routines] }, ["r1", "t:pull"], now); assert.deepEqual([ids(b), b.repeats], [["r1", "t:pull"], false]);
  assert.deepEqual(ids(H.withRepeats(b, ["r1"], now)), ["r1"]);
});
