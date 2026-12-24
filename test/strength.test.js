/* node --test */
const test = require("node:test"), assert = require("node:assert"), X = require("../public/js/strength.js"), E = require("../public/js/engine.js"), Hevy = require("../public/js/hevy.js");
const now = Date.UTC(2026, 11, 23, 12), DAY = 864e5, me = { sex: "m", age: 30 };
const T = [["Bench Press (Barbell)", "chest"], ["Incline Bench Press (Dumbbell)", "chest"], ["Lat Pulldown (Cable)", "lats"], ["Bent Over Row (Barbell)", "upper_back"], ["Pull Up", "lats"], ["Pull Up (Weighted)", "lats"], ["Seated Overhead Press (Barbell)", "shoulders"], ["Lateral Raise (Dumbbell)", "shoulders"],
  ["Preacher Curl (Barbell)", "biceps"], ["Bicep Curl (Dumbbell)", "biceps"], ["Hammer Curl (Dumbbell)", "biceps"], ["Triceps Pushdown", "triceps"], ["Skullcrusher (Barbell)", "triceps"], ["Squat (Barbell)", "quadriceps"], ["Leg Press (Machine)", "quadriceps"], ["Deadlift (Barbell)", "glutes"], ["Romanian Deadlift (Barbell)", "hamstrings"], ["Lying Leg Curl (Machine)", "hamstrings"], ["Plank", "abdominals"]];
const idOf = t => t.replace(/\W+/g, "-");
const tpl = Object.fromEntries(T.map(([title, m]) => [idOf(title), { id: idOf(title), title, type: "weight_reps", primary_muscle_group: m, secondary_muscle_groups: [] }]));
const w = (ago, lifts, title = "Gym") => ({ id: title + ago, title, start_time: new Date(now - ago * DAY).toISOString(), end_time: new Date(now - ago * DAY + 36e5).toISOString(), exercises: lifts.map(([t, kg, reps]) => ({ title: t, exercise_template_id: idOf(t), sets: [{ type: "normal", weight_kg: kg, reps }] })) });
const plan = (workouts, o = {}) => X.plan({ workouts, tpl, bw: 80, me, now, ...o }), of = (p, g) => p.rows.filter(r => r.g === g);
const FULL = [["Bench Press (Barbell)", 80, 5], ["Lat Pulldown (Cable)", 60, 8], ["Seated Overhead Press (Barbell)", 50, 5], ["Preacher Curl (Barbell)", 30, 8], ["Triceps Pushdown", 30, 10], ["Skullcrusher (Barbell)", 30, 8], ["Squat (Barbell)", 100, 5], ["Deadlift (Barbell)", 120, 5]];

test("nothing to test when every muscle group has enough recent lifts", () => { const p = plan([w(5, FULL)]); assert.deepEqual([p.rows, p.gaps], [[], []]); assert.equal(p.covered.length, 7); });
test("only the gaps are filled, with two lifts where there's nothing", () => {
  const p = plan([w(5, FULL.filter(l => !/Curl|Skull/.test(l[0])))]);
  assert.deepEqual(p.gaps, ["Triceps", "Biceps"]); assert.equal(of(p, "Biceps").length, 2); assert.equal(of(p, "Triceps").length, 1);
  assert.equal(of(p, "Triceps")[0].title, "Skullcrusher (Barbell)", "not the one they already do"); assert.notEqual(of(p, "Biceps")[0].kind, of(p, "Biceps")[1].kind);
});
test("old lifts leave a gap, and are the first choice to test", () => { const p = plan([w(5, FULL.filter(l => !/Curl/.test(l[0]))), w(120, [["Hammer Curl (Dumbbell)", 16, 10]])]); assert.equal(of(p, "Biceps")[0].title, "Hammer Curl (Dumbbell)"); assert.ok(of(p, "Biceps")[0].own); });
test("a new account gets one lift for each muscle group, never twice the same, and no made-up weights", () => {
  const p = plan([]); assert.equal(p.rows.length, 7); assert.equal(new Set(p.rows.map(r => r.id)).size, 7); assert.ok(p.rows.every(r => r.sets.every(s => s.weight_kg == null)));
  assert.equal(plan([], { tpl: {} }).rows.length, 0); assert.equal(plan([], { bw: null }).rows.length, 7);
});
test("weights come from the log, or from how strong they are elsewhere", () => {
  const p = plan([w(5, FULL.filter(l => !/Curl|Bench/.test(l[0]))), w(100, [["Bench Press (Barbell)", 100, 1]])]), b = of(p, "Chest")[0], c = of(p, "Biceps")[0];
  const kg = b.sets.map(s => s.weight_kg), top = b.sets.find(s => s.type === "normal"); assert.deepEqual([b.title, top.weight_kg, top.reps], ["Bench Press (Barbell)", 80, 5]); assert.ok(kg[0] < kg[1] && kg[1] < 80 && kg[3] < 80 && kg[3] === kg[4]);
  assert.ok(!c.own && c.sets.every(s => s.weight_kg > 0)); assert.ok(p.rows.every(r => r.sets.every(s => s.weight_kg == null || Math.abs(s.weight_kg / 0.5 % 1) < 0.01)));
});
test("pounds land on 5 lb steps", () => X.setsFor("Bench Press (Barbell)", 100, 80, true).forEach(s => { const lb = s.weight_kg * 2.20462; assert.ok(Math.abs(lb / 5 - Math.round(lb / 5)) < 0.01, lb); }));
test("reps and added weight", () => {
  assert.deepEqual(X.setsFor("Pull Up", 10, 80).map(s => [s.weight_kg, s.reps]), [[null, 10], [null, 6], [null, 6]]); assert.deepEqual(X.setsFor("Pull Up", 1, 80).map(s => s.reps), [1, 1, 1]);
  const s = X.setsFor("Pull Up (Weighted)", 30, 80); assert.equal(s[1].weight_kg, 15); assert.ok(s[2].weight_kg == null || s[2].weight_kg < 15); assert.equal(X.setsFor("Pull Up (Weighted)", 2, 80)[1].weight_kg, null, "bodyweight is enough");
  for (const kg of [1, 2, 3, 5, 9, 20, 21, 40, 300]) for (const t of ["Lateral Raise (Dumbbell)", "Squat (Barbell)", "Lying Leg Curl (Machine)"]) { const l = X.setsFor(t, kg, 80), top = l.find(s => s.type === "normal").weight_kg; assert.ok(l.every(s => s.weight_kg > 0 && s.weight_kg <= top)); assert.ok(l.filter(s => s.type === "warmup").every(s => s.weight_kg < top)); }
});
test("picks, leaving out and adding are kept until the test is done", () => {
  const old = [w(5, FULL.filter(l => !/Curl/.test(l[0])))], choice = { picks: { Biceps: idOf("Bicep Curl (Dumbbell)"), Back: "nope", Nope: "x" }, off: ["Biceps 2", "x"], add: ["Chest"], at: now - DAY };
  const p = plan(old, { test: choice }); assert.equal(of(p, "Biceps")[0].title, "Bicep Curl (Dumbbell)"); assert.ok(of(p, "Biceps")[1].off); assert.equal(of(p, "Chest").length, 1);
  assert.equal(of(plan([...old, w(0.5, [["Hammer Curl (Dumbbell)", 16, 8]], E.TEST)], { test: choice }), "Chest").length, 0);
  for (const bad of [null, 5, "x", [], { picks: [], off: {}, add: 1, at: "x" }]) assert.deepEqual(X.clean(bad), { picks: {}, off: [], add: [], at: 0 });
});
test("the result compares each muscle group with before the test", () => {
  const old = w(40, [["Preacher Curl (Barbell)", 25, 8], ["Squat (Barbell)", 100, 5]]), t = w(1, [["Preacher Curl (Barbell)", 45, 5], ["Lat Pulldown (Cable)", 60, 5]], E.TEST), r = X.result({ workouts: [old, t], tpl, bw: 80, me });
  assert.deepEqual(r.rows.map(x => x.g), ["Back", "Biceps"]); assert.equal(r.rows[0].was.i, null); assert.ok(r.rows[0].now.i != null); assert.ok(r.rows[1].now.pct > r.rows[1].was.pct); assert.equal(X.result({ workouts: [old], tpl, bw: 80, me }), null);
});
test("the routine is recognised, whatever Hevy leaves empty", () => { const { rows } = plan([]), r = { exercises: rows.map(x => ({ exercise_template_id: x.id, sets: x.sets.map(s => ({ type: s.type, weight_kg: undefined, reps: s.reps })) })) }; assert.ok(X.same(rows, r)); assert.ok(!X.same(rows.slice(1), r)); assert.ok(!X.same(rows, null)); });
test("a test is kept out of the split, stand-ins and everyday targets", () => {
  const t = [["Bench Press (Barbell)", 100, 3]], a = w(2, t, E.TEST), b = w(9, t, E.TEST), n = w(12, [["Bench Press (Barbell)", 80, 8]], "Push"), day = { id: "push", name: "Push", routines: ["r"] }, r = { id: "r", title: "Push", exercises: n.exercises };
  assert.equal(E.dayOf(a, [day], [r], tpl), null); assert.equal(E.target(n.exercises[0], [a, n], tpl).last.weight, 80);
  assert.deepEqual(Hevy.withRepeats({ workouts: [a, b], routines: [] }, [], now).routines, []);
  const d = Hevy.withRepeats({ workouts: [], routines: [r, { id: "t", title: "gradatim strength test ", exercises: [] }] }, [], now); assert.deepEqual([d.routines.map(q => q.id), d.test.id], [["r"], "t"]); assert.equal(Hevy.withRepeats(d, [], now).test.id, "t");
});
