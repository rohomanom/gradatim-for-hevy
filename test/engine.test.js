/* node --test */
const test = require("node:test"), assert = require("node:assert");
const E = require("../public/js/engine.js"), Std = require("../public/js/standards.js"), Sample = require("./sample.js"), Split = require("../public/js/split.js");
const now = new Date(2026, 11, 22, 17, 0).getTime(), D = Sample(now), tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t]));
const days = D.routines.map(r => ({ id: r.id, name: r.title, routines: [r.id] }));
const go = (feel = {}, pick) => { const rec = E.recovery(D.workouts, tpl, feel, now); return { rec, s: E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days, rec, pick, now }) }; };
const say = (m, v, feel = {}, at = now) => E.answer(feel, m, v, at);

test("suggests the longest-left day that is ready", () => { const { s } = go(); assert.equal(s.kind, "go"); assert.equal(s.at.day.name, "Pull Day"); });
test("yesterday's muscles are not ready", () => assert.ok(go().rec.Chest.pct < E.READY));
test("a sore back moves the suggestion on", () => { const { s } = go(say("Back", 5)); assert.notEqual(s.at.day.name, "Pull Day"); assert.match(s.why, /Pull Day is due first/); });
test("everything sore means rest", () => { let f = {}; E.MUSCLES.forEach(m => f = say(m, 5, f)); assert.equal(go(f).s.kind, "rest"); });
const H = 36e5, left = (m, feel) => (E.recovery(D.workouts, tpl, feel, now)[m].ready - now) / H;
test("a check-in moves the time left: 1 halves, 2 leaves, 3 to 5 add", () => {
  const base = left("Chest", {}), near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + " vs " + b);
  assert.ok(base > 5);
  near(left("Chest", say("Chest", 1)), base / 2); near(left("Chest", say("Chest", 2)), base);
  near(left("Chest", say("Chest", 3)), base + 12); near(left("Chest", say("Chest", 4)), base + 24); near(left("Chest", say("Chest", 5)), base + 48);
});
test("sore on a muscle that was ready makes it not ready, and a 1 never makes one worse", () => {
  const r = v => E.recovery(D.workouts, tpl, v ? say("Back", v) : {}, now).Back.pct;
  assert.ok(r() >= E.READY); assert.ok(r(3) < E.READY); assert.ok(r(5) < r(4) && r(4) < r(3)); assert.ok(r(1) >= E.READY); assert.equal(r(2), r());
});
test("changing today's answer starts again, and taking it back undoes it", () => {
  const twice = say("Chest", 3, say("Chest", 5)); assert.equal(twice.Chest.length, 1); assert.equal(left("Chest", twice), left("Chest", say("Chest", 3)));
  assert.deepEqual(say("Chest", null, twice), {});
});
test("asks from the day after, daily, until it's a 1", () => {
  const ask = (feel, at = now) => E.checks(D.workouts, tpl, feel, at).map(x => x.m), day = 864e5;
  assert.ok(["Chest", "Shoulders", "Triceps"].every(m => ask({}).includes(m)));
  const c = E.checks(D.workouts, tpl, {}, now).find(x => x.m === "Chest"); assert.equal(c.ago, 1); assert.match(c.exercise, /Bench Press/);
  assert.ok(ask(say("Chest", 1)).includes("Chest"), "can still be changed today"); assert.ok(!ask(say("Chest", 1), now + day).includes("Chest"));
  const sore = say("Chest", 4); assert.ok(ask(sore, now + day).includes("Chest")); assert.ok(ask(say("Chest", 3, sore, now + day), now + 5 * day).includes("Chest"));
  assert.ok(!ask({}, now + 5 * day).includes("Chest"), "left alone, it's assumed better");
  const today = [{ ...D.workouts.find(w => w.routine_id === "r-push"), start_time: new Date(now - 3 * H).toISOString(), end_time: new Date(now - 2 * H).toISOString() }];
  assert.deepEqual(E.checks(today, tpl, {}, now), []);
});
test("training a muscle again starts its check-ins again", () => {
  const next = { ...D.workouts.find(w => w.routine_id === "r-push"), id: "new", start_time: new Date(now + 48 * H).toISOString(), end_time: new Date(now + 49 * H).toISOString() };
  const c = E.checks([next, ...D.workouts], tpl, say("Chest", 1), now + 73 * H).find(x => x.m === "Chest"); assert.equal(c.prev, null); assert.equal(c.ago, 1);
});
test("bad saved check-ins are dropped", () => assert.deepEqual(E.cleanFeel({ Chest: [{ d: "2026-12-22", v: 9, t: now }, { d: "2026-12-22", v: 3, t: now }, null], Back: "x", Quads: [{ d: "2026-10-03", v: 2, t: now - 80 * 864e5 }] }, now), { Chest: [{ d: "2026-12-22", v: 3, t: now }] }));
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
  const m = { sex: "m" }, b = E.level("Bench Press (Barbell)", 107, 80, m); assert.equal(b.name, "Intermediate"); assert.equal(b.pct, 66); assert.ok(b.measured); assert.ok(b.main); assert.equal(E.level("Bench Press (Barbell)", 200, 80, m).i, 4);
  assert.equal(E.level("Bicep Curl (Dumbbell)", 16, 80).main, false); assert.equal(E.level("Bench Press (Barbell)", 100, null), null); assert.equal(E.level("Pull Up (Assisted)", 20, 80), null);
});
test("levels differ by sex and age, and rise more slowly than bodyweight", () => {
  const at = (t, bw, me) => Std.levels(t, bw, me).at, B = "Bench Press (Barbell)", m = at(B, 70, { sex: "m" }), f = at(B, 70, { sex: "f" }), none = at(B, 70);
  assert.ok(m[1] > f[1] && none[1] < m[1] && none[1] > f[1]); assert.ok(at(B, 70, { sex: "m", age: 52 })[1] < m[1]); assert.deepEqual(at(B, 70, { sex: "m", age: 30 }), m);
  const heavy = at(B, 140, { sex: "m" }); assert.ok(heavy[1] > m[1] && heavy[1] < m[1] * 2);
  for (const sex of ["m", "f"]) for (const t of ["Squat (Barbell)", B, "Deadlift (Barbell)"]) for (let bw = 40; bw <= 160; bw += 5) { const a = at(t, bw, { sex }); assert.ok(a.every((v, i) => !i || v > a[i - 1]), t + bw); }
});
test("levels pick the right exercise, and leave out ones with no fair estimate", () => {
  const at = t => Std.levels(t, 80, { sex: "m" }).at[1], less = (a, b) => assert.ok(at(a) < at(b), a + " < " + b);
  less("Single Leg Extensions", "Leg Extension (Machine)"); less("Seated Incline Curl (Dumbbell)", "Bicep Curl (Barbell)"); less("Incline Bench Press (Dumbbell)", "Incline Bench Press (Barbell)"); less("Standing Leg Curls", "Lying Leg Curl (Machine)"); less("Upright Row (Barbell)", "Bent Over Row (Barbell)"); less("Rear Delt Reverse Fly (Dumbbell)", "Rear Delt Reverse Fly (Machine)");
  ["Pull Up (Assisted)", "Chest Press (Band)", "Farmers Walk", "Wall Ball", "Push Up (Weighted)", "My made-up move"].forEach(t => assert.equal(Std.levels(t, 80), null, t));
  const p = E.level("Weighted Dip", 40, 80, { sex: "m" }); assert.ok(p.next > 0);
});
test("plain pull-ups and chin-ups go by reps", () => {
  const m = { sex: "m" }, L = Std.levels("Pull Up", 80, m); assert.deepEqual([L.from, ...L.at], [1, 4, 10, 16, 24]); assert.ok(L.count && !L.plus); assert.equal(E.level("Chin Up", 12, 80, m).name, "Intermediate");
  [45, 60, 85].forEach(bw => { const f = Std.levels("Pull Up", bw, { sex: "f" }), a = [f.from, ...f.at]; assert.ok(a.every((x, i) => x >= 1 && (!i || x > a[i - 1]))); });
  const a = lift([[null, 8]], 20, "pu", "Pull Up"), b = lift([[null, 11]], 3, "pu", "Pull Up"), H = E.history([a, b], 80); assert.deepEqual([H.pu.points.map(p => p.v), H.pu.bw], [[8, 11], true]);
  const g = E.leagues(H, { pu: { primary_muscle_group: "lats" } }, (t, v) => E.level(t, v, 80, m), now).find(x => x.name === "Back"); assert.equal(g.counted.length, 1); assert.ok(!g.missing.includes("pull-up or chin-up"));
  const best = E.bests(E.lifts([a, b], 80)); assert.deepEqual([best.length, best[0].v, best[0].reps1, best[0].weight], [1, 11, true, 0]);
  assert.deepEqual(E.pbs(b, [a, b], () => false, 80).map(p => [p.kind, p.was, p.v]), [["reps", 8, 11]]);
});
test("triceps dips go by reps, and chest dips don't count", () => {
  const m = { sex: "m" }, L = Std.levels("Triceps Dip", 80, m), T = { td: { primary_muscle_group: "triceps" }, cd: { primary_muscle_group: "chest" } }; assert.ok(L.count); assert.deepEqual([L.from, ...L.at], [1, 7, 14, 21, 29]);
  const run = w => E.leagues(E.history([w], 80), T, (t, v) => E.level(t, v, 80, m), now), of = (l, n) => l.find(g => g.name === n), a = run(lift([[null, 15]], 2, "td", "Triceps Dip")), b = run(lift([[20, 8]], 2, "cd", "Chest Dip (Weighted)"));
  assert.equal(of(a, "Triceps").counted[0].l.name, "Intermediate"); assert.ok(b.every(g => !g.counted.length)); assert.ok(!Std.counts("Chest Dip") && !Std.counts("Floor Triceps Dip") && !Std.counts("Triceps Dip (Assisted)"));
});
test("weighted lifts are in added weight, with today's bodyweight put in", () => {
  const W = "Pull Up (Weighted)", c = lift([[20, 6]], 2, "w", W), d = lift([[25, 6]], 1, "w", W);
  assert.equal(E.history([c], 80).w.points[0].v, 40); assert.equal(E.lifts([c], 80)[0].points[0].v, 40); assert.equal(E.lifts([c], null)[0].points[0].v, 24);
  assert.deepEqual(E.pbs(d, [c, d], () => false, 80).filter(p => p.kind !== "volume").map(p => [p.kind, p.was, p.v]), [["e1rm", 40, 46], ["weight", 20, 25]]);
  assert.equal(E.power(W, 40, 80), 120); assert.ok(!Std.adds("Crunch (Weighted)") && !Std.adds("Triceps Dip") && !Std.adds("Pull Up (Assisted)"));
  const own = { [Std.key(W)]: [0, 10, 20, 40, 60] }; [70, 90].forEach(bw => { const L = Std.levels(W, bw, { sex: "m", own }); assert.deepEqual([L.from, ...L.at], [0, 10, 20, 40, 60].map(v => v + bw)); assert.equal(E.level(W, 20, bw, { sex: "m", own }).i, 2); });
  ["Pull Up (Weighted)", "Chin Up (Weighted)", "Triceps Dip (Weighted)", "Chest Dip (Weighted)"].forEach(t => ["m", "f", null].forEach(sex => [45, 65, 85, 120].forEach(bw => { const L = Std.levels(t, bw, { sex }), a = [L.from, ...L.at]; assert.ok(L.plus && a.every((x, i) => x >= bw && (!i || x >= a[i - 1] + 2.5)), t + sex + bw); })));
});
test("someone's own level values replace ours for that lift only", () => {
  const B = "Bench Press (Barbell)", own = { [B]: [50, 100, 120, 140, 160] }, at = (t, v) => E.level(t, v, 80, { sex: "m", own });
  assert.equal(at(B, 99).i, 0); assert.equal(at(B, 110).i, 1); assert.ok(Math.abs(at(B, 110).part - 0.5) < 1e-9); assert.equal(at(B, 160).i, 4); assert.ok(at(B, 110).own);
  assert.equal(at(B, 40).part, 0); assert.ok(Math.abs(at(B, 75).part - 0.5) < 1e-9); assert.deepEqual(at("Squat (Barbell)", 150), E.level("Squat (Barbell)", 150, 80, { sex: "m" }));
  Std.LEAGUES.forEach(g => g.lifts.forEach(l => l[1].forEach(t => assert.ok(Std.levels(t, 80), t))));
});
test("muscle leagues average recent lifts, published ones twice", () => {
  const T = { bench: { primary_muscle_group: "chest" }, db: { primary_muscle_group: "chest" }, fly: { primary_muscle_group: "chest" }, dl: { primary_muscle_group: "glutes" } }, rate = (t, v) => E.level(t, v, 80, { sex: "m" });
  const run = ws => Object.fromEntries(E.leagues(E.history(ws), T, rate, now).map(g => [g.name, g])), w = lift([[100, 5]], 5), d = lift([[30, 8]], 4, "db", "Bench Press (Dumbbell)"), f = lift([[20, 10]], 3, "fly", "Butterfly (Pec Deck)");
  const one = run([w]).Chest, two = run([w, d, f]).Chest, s = x => x.l.score;
  assert.equal(one.counted.length, 1); assert.equal(one.i, one.counted[0].l.i);
  assert.ok(Math.abs(two.i + two.part - (2 * s(two.counted[0]) + s(two.counted[1])) / 3) < 1e-9); assert.deepEqual(two.rest.map(x => x.L.id), ["fly"]); assert.ok(!two.missing.includes("bench press") && two.missing.includes("incline bench press"));
  const old = run([lift([[100, 5]], 120)]).Chest; assert.equal(old.i, null); assert.equal(old.missing[0], "bench press");
  const pull = run([lift([[150, 3]], 2, "dl", "Deadlift (Barbell)")]); assert.ok(pull.Back.i != null && pull["Hamstrings and glutes"].i != null); assert.equal(pull.Calves.open, false);
  assert.equal(run([lift([[300, 5]], 2)]).Chest.i, 4);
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
test("bad saved hours are dropped", () => assert.deepEqual(E.cleanHours({ all: "x", by: { Chest: 9999, Back: 72, Nope: 48 } }), { all: 56, by: { Back: 72 }, learn: true }));
{
  const T = { x: { id: "x", primary_muscle_group: "chest" } }, day = 864e5, hours = { all: 56, by: {}, learn: true }, off = { ...hours, learn: false };
  const w = d => ({ start_time: new Date(now - d * day - H).toISOString(), end_time: new Date(now - d * day).toISOString(), exercises: [{ exercise_template_id: "x", sets: Array(10).fill({ type: "normal", reps: 8 }) }] });
  /* a session on each of these days ago, answered v a day later */
  const run = (ds, v) => [ds.map(w), { Chest: ds.map(d => ({ d: E.ymd(now - (d - 1) * day), v, t: now - (d - 1) * day })).filter(a => a.t < now) }];
  const chest = (ds, v, h = hours, at = now) => E.learned(...(([a, f]) => [a, T, f])(run(ds, v)), at, h).Chest;
  test("learning needs 4 answers in 30 days", () => {
    assert.equal(chest([12, 9, 6], 1).hours, 56); assert.equal(chest([12, 9, 6], 1).n, 3);
    assert.ok(chest([12, 9, 6, 3], 1).hours < 56); assert.equal(chest([40, 9, 6, 3], 1).hours, 56, "one is too old");
  });
  test("no soreness shortens, 2 leaves it, soreness lengthens, all within limits", () => {
    const ds = [12, 9, 6, 3], [a, b, c, d] = [1, 2, 3, 5].map(v => chest(ds, v).hours);
    assert.ok(a < b && b === 56 && c > b && d > c); assert.ok(a >= 24 && d <= Math.round(56 * E.LEARN.hi));
    assert.equal(chest(ds, 5, { ...hours, by: { Chest: 120 } }).hours, 120); assert.equal(chest(ds, 2, { ...hours, by: { Chest: 80 } }).hours, 80);
  });
  test("a break moves it back to the default between day 14 and day 28", () => {
    const ds = [12, 9, 6, 3], at = (d, v = 1) => chest(ds, v, hours, now + (d - 3) * day).hours, full = at(3);
    assert.equal(at(13), full); assert.ok(at(18) > full && at(18) < at(24) && at(24) < 56); assert.equal(at(28), 56); assert.equal(at(40), 56);
    assert.equal(at(28, 5), at(3, 5), "a longer time never gets shorter from a break");
    /* coming back after the break doesn't bring the short time straight back */
    const [ws, f] = run([29, 26, 24, 22], 1), after = E.learned([...ws, w(1)], T, f, now, hours).Chest.hours; assert.ok(after > full && after <= 56);
  });
  test("the trend needs enough to go on, and says which way it's going", () => {
    const ds = [25, 20, 15, 10], go = vs => { const [ws, f] = run(ds, 2); f.Chest.forEach((a, i) => a.v = vs[i]); return [ws, f]; }, at = (vs, t = now) => { const [ws, f] = go(vs); return E.recoveryTrend(E.learned(ws, T, f, t, hours).Chest); };
    assert.equal(at([4, 4, 1, 1]).way, -1); assert.equal(at([1, 1, 4, 4]).way, 1); assert.equal(at([2, 2, 2, 2]).way, 0);
    const d = at([4, 4, 1, 1]); assert.ok(d.off < 0 && at([1, 1, 4, 4]).off > 0 && at([2, 2, 2, 2]).off === 0 && d.lateSets === 10, "distance from the default"); assert.ok(d.before > d.late[1].hours && d.late.length === 2 && d.late[1].w.start_time);
    assert.equal(at([4, 4, 1, 1], now + 6 * day).way, 1, "left alone, it goes up");
    const [ws, f] = run(ds.slice(1), 1); assert.equal(E.recoveryTrend(E.learned(ws, T, f, now, hours).Chest).way, null);
  });
  test("recovery uses the learned time only when it's on, and a session's own answers don't change its starting point", () => {
    const [ws, f] = run([13, 10, 7, 4, 1], 5), ready = (feel, h) => E.recovery(ws, T, feel, now, h).Chest.ready;
    assert.ok(ready(f, hours) > ready(f, off)); assert.equal(ready({ Chest: f.Chest.slice(0, 3) }, hours), ready({ Chest: f.Chest.slice(0, 3) }, off));
    const today = E.answer(f, "Chest", 2, now); assert.equal(ready(today, hours), ready(f, hours));
  });
  test("answers are kept long enough to learn from", () => { const f = E.cleanFeel({ Chest: [40, 80].map(d => ({ d: E.ymd(now - d * day), v: 1, t: now - d * day })) }, now); assert.equal(f.Chest.length, 1); });
}
test("search finds any exercise by its words, done ones first, and never mixes timed with counted", () => {
  const ex = { exercise_template_id: "bench" }, ids = (q, skip) => E.find(ex, q, D.workouts, tpl, skip).map(x => x.id);
  assert.deepEqual(ids("press machine").sort(), ["benchm", "legpress"]); assert.equal(ids("press machine")[0], "legpress");
  assert.deepEqual(ids("running"), []); assert.deepEqual(ids("  "), []); assert.ok(!ids("press", ["ohp"]).includes("ohp")); assert.ok(!ids("bench").includes("bench"));
});
test("a routine's other sets are listed beside the top weight", () => {
  const set = (weight_kg, reps, type = "normal") => ({ type, weight_kg, reps }), press = { exercise_template_id: "press", sets: [set(60, 10, "warmup"), set(150, 8), set(150, 6), set(180, 8)] };
  assert.deepEqual(E.others(press, E.planned(press).at), [{ kg: 150, n: 2, reps: [6, 8] }]);
  const last = E.parts({ id: "r1", exercises: [press] }, 0, { press: 2 }, {}); assert.deepEqual(E.others(press, last.flatMap(p => p.at)), [{ kg: 150, n: 2, reps: [6, 8] }]);
  const flat = { sets: [set(150, 8), set(150, 8), set(150, 8)] }; assert.deepEqual(E.others(flat, E.planned(flat).at), []);
});
test("planned reads the top working sets of a routine", () => {
  const p = E.planned({ sets: [{ type: "warmup", weight_kg: 90, reps: 5 }, { type: "normal", weight_kg: 65, reps: 8 }, { type: "normal", weight_kg: 75, reps: 6 }, { type: "normal", weight_kg: 75, reps: 4 }] });
  assert.deepEqual(p, { top: 75, sets: 2, range: null, at: [2, 3], list: [6, 4], reps: [4, 6] });
  assert.equal(E.planned({ sets: [{ type: "normal", weight_kg: 40 }, { type: "normal", weight_kg: 30 }] }, true).top, 30);
  assert.deepEqual(E.planned({ sets: [{ type: "normal", weight_kg: null, reps: 8 }] }), { top: null, sets: 1, range: null, at: [0], list: [8], reps: [8, 8] });
});
test("training everything in the split today isn't called unrecovered", () => {
  const now = Date.now(), at = h => new Date(now - h * 36e5).toISOString(), run = { id: "run", title: "Running", type: "distance_duration", primary_muscle_group: "cardio", secondary_muscle_groups: [] };
  const routines = [{ id: "c", title: "Cardio", exercises: [{ title: "Running", exercise_template_id: "run", sets: [{ type: "normal" }] }] }], workouts = [{ id: "w", title: "Cardio", routine_id: "c", start_time: at(0.002), end_time: at(0.001), exercises: routines[0].exercises }], tpl = { run }, days = [{ id: "cardio", name: "Cardio", routines: ["c"] }];
  const s = E.suggest({ workouts, routines, tpl, days, rec: E.recovery(workouts, tpl, {}, now), now });
  assert.equal(s.kind, "done"); assert.equal(s.at.day.id, "cardio"); assert.equal(s.why, "That's everything in your split for today.");
});
test("answers are worked out again for a new list, a longer one or other exercises", () => {
  const now = Date.now(), w = (id, d) => ({ id, title: id, start_time: new Date(now - d * 864e5).toISOString(), end_time: new Date(now - d * 864e5 + 36e5).toISOString(), exercises: [{ title: "Bench", exercise_template_id: "b", sets: [{ type: "normal", weight_kg: 50, reps: 8 }] }] });
  const list = [w("old", 9)], first = E.newestFirst(list); first.reverse(); first.pop();
  assert.equal(E.newestFirst(list).length, 1); list.push(w("new", 2)); assert.deepEqual(E.newestFirst(list).map(x => x.id), ["new", "old"]);
  const ex = list[0].exercises, as = g => ({ b: { id: "b", primary_muscle_group: g, secondary_muscle_groups: [] } });
  assert.deepEqual(E.load(ex, as("chest")), { Chest: 1 }); assert.deepEqual(E.load(ex, as("calves")), { Calves: 1 });
  assert.equal(E.target(ex[0], list, as("chest")).last.date, list[1].start_time);
});

/* ---------- top and back-off sets ---------- */
const plain3 = (...a) => a.map(([weight_kg, reps, rpe = null, type = "normal"]) => ({ type, weight_kg, reps, rpe }));
const TR = { id: "r1", title: "Upper", exercises: [{ title: "Bench Press (Barbell)", exercise_template_id: "bench", sets: plain3([40, 10, null, "warmup"], [100, 4], [90, 6], [90, 6]) }] };
const logged = (sets, ago = 7, routine_id = "r1") => ({ id: "x" + ago + routine_id, title: "Upper", routine_id, start_time: new Date(now - ago * 864e5).toISOString(), end_time: new Date(now - ago * 864e5 + 36e5).toISOString(), exercises: [{ title: "Bench Press (Barbell)", exercise_template_id: "bench", sets: plain3(...sets) }] });
const both = (logs, r = TR, n = 0) => E.parts(r, 0, { bench: n }, tpl).map(p => E.target(p.ex, logs, tpl, null, false, p.role));
test("a first set heavier than the second is guessed as the top set", () => {
  assert.deepEqual(E.guessTops(TR, tpl), { bench: 0 });
  assert.deepEqual(E.guessTops({ exercises: [{ ...TR.exercises[0], sets: plain3([80, 8], [80, 8]) }] }, tpl), {});
});
test("parts keep their place in the routine, warm-ups included", () => {
  const p = E.parts(TR, 0, { bench: 0 }, tpl); assert.deepEqual(p.map(x => [x.part, x.at]), [["top", [1]], ["back", [2, 3]]]);
  assert.equal(E.parts(TR, 0, {}, tpl), null); assert.equal(E.parts(TR, 0, { bench: 7 }, tpl), null); assert.equal(E.parts(TR, 0, { bench: 2 }, tpl).length, 1);
});
test("4 reps on a top set never drops it, 3 hard ones do, and the routine's reps with some left raise it", () => {
  const go = (reps, rpe) => both([logged([[100, reps, rpe], [90, 6, 9]])])[0];
  [[4, 10], [5, 10], [4, null], [6, 9.5], [5, 8.5], [3, 7]].forEach(q => assert.equal(go(...q).go, 0, q.join(" at ")));
  assert.equal(go(3, 10).go, -1); assert.equal(go(3, null).go, -1); assert.equal(go(3, 10).reps, 4); assert.equal(go(6, 8).go, 1); assert.equal(go(5, 8).go, 1); assert.equal(go(4, 8).reps, 4);
  assert.equal(go(4, 10).weight, 100);
});
test("a tired muscle still lowers a top set", () => { const p = E.parts(TR, 0, { bench: 0 }, tpl)[0]; assert.equal(E.target(p.ex, [logged([[100, 4, 10]])], tpl, { Chest: { pct: 40 } }, false, p.role).go, -1); });
test("back-off sets are judged by themselves", () => {
  const [a, b] = both([logged([[60, 5], [100, 4, 10], [90, 8, 8], [90, 7, 8]])]);
  assert.deepEqual([a.last.weight, a.last.reps, b.last.weight, b.last.reps, b.go], [100, [4], 90, [8, 7], 1]);
});
test("this routine's own sessions come before a newer one from another routine", () => assert.equal(both([logged([[70, 10]], 2, "other"), logged([[100, 5, 9], [90, 6]])])[0].last.weight, 100));
test("no back-off sets logged yet keeps the routine's", () => { const b = both([logged([[100, 4]])])[1]; assert.equal(b.weight, null); assert.match(b.why, /None logged yet/); });
test("saved top sets are checked", () => assert.deepEqual(E.cleanTops({ r1: { bench: 0, bad: -1, worse: "1" }, r2: [], r3: null, r4: {} }), { r1: { bench: 0 }, r4: {} }));

/* ---------- progression style ---------- */
const styled = (style, sets, prev, range) => E.target({ title: "Bench Press (Barbell)", exercise_template_id: "bench", sets: [{ type: "normal", range }] }, [lift(sets), ...(prev ? [lift(prev, 14)] : [])], tpl, null, false, null, style).go;
const all3 = (...a) => ["steady", "balanced", "bold"].map(s => styled(s, ...a));
test("each style moves the weight when its explanation says", () => {
  assert.deepEqual(all3([[60, 8, 8]]), [0, 1, 1]); assert.deepEqual(all3([[60, 8, 8]], [[60, 8, 8]]), [1, 1, 1]); assert.deepEqual(all3([[60, 8, 8]], [[60, 8, 8.5]]), [0, 1, 1]);
  assert.deepEqual(all3([[60, 7, 8.5]]), [0, 0, 1]); assert.deepEqual(all3([[60, 5, 9]]), [-1, 0, 0]);
  assert.deepEqual(all3([[60, 5, 9.5]]), [-1, -1, 0]); assert.deepEqual(all3([[60, 5, 9.5]], [[60, 5, 10]]), [-1, -1, -1]);
});
test("each style has rules without RPE, and with a rep range", () => {
  assert.deepEqual(all3([[60, 8]]), [0, 0, 1]); assert.deepEqual(all3([[60, 8]], [[60, 8]]), [0, 1, 1]); assert.deepEqual(all3([[60, 10]], [[60, 10]]), [1, 1, 1]); assert.deepEqual(all3([[60, 12]]), [0, 1, 1]);
  assert.deepEqual(all3([[60, 5]], [[60, 6]]), [-1, 0, 0]); assert.deepEqual(all3([[60, 4]], [[60, 6]]), [-1, -1, 0]); assert.deepEqual(all3([[60, 3]], [[60, 4]]), [-1, -1, -1]);
  assert.deepEqual(all3([[60, 12]], null, [8, 12]), [0, 1, 1]); assert.deepEqual(all3([[60, 6]], [[60, 9]], [8, 12]), [-1, -1, 0]);
});
test("Steady never beats Balanced, and Balanced never beats Bold", () => {
  const R = [null, 7, 8, 8.5, 9, 9.5, 10], N = [2, 3, 4, 5, 6, 8, 10, 12];
  for (const range of [undefined, [3, 5], [8, 12]]) for (const a of N) for (const r of R) for (const b of [null, ...N]) for (const q of b ? R : [null]) {
    const got = [all3([[60, a, r]], b && [[60, b, q]], range)], top = { id: "r1", exercises: [{ title: "Bench Press (Barbell)", exercise_template_id: "bench", sets: [{ type: "normal", weight_kg: 60, range }] }] }, p = E.parts(top, 0, { bench: 0 }, tpl)[0];
    got.push(["steady", "balanced", "bold"].map(s => E.target(p.ex, [logged([[60, a, r]]), ...(b ? [logged([[60, b, q]], 14)] : [])], tpl, null, false, p.role, s).go));
    got.forEach((g, i) => { assert.ok(g[0] <= g[1] && g[1] <= g[2], [i ? "top" : "plain", range, a, r, b, q, g].join(" ")); if (i && a >= 4) assert.ok(g[0] >= 0); });
  }
});
test("no style, or an unknown one, is Balanced", () => { assert.equal(E.cleanStyle("toString"), "balanced"); assert.equal(E.cleanStyle(null), "balanced"); assert.equal(styled(undefined, [[60, 8, 8]]), 1); });

/* ---------- the routine's own reps ---------- */
const aimFor = (goals, sets, prev, style) => E.target({ title: "Bench Press (Barbell)", exercise_template_id: "bench", sets: goals.map(reps => ({ type: "normal", weight_kg: 60, reps })) }, [lift(sets), ...(prev ? [lift(prev, 14)] : [])], tpl, null, false, null, style);
const got = t => [t.go, t.weight, t.reps];
test("the weight goes up only once every set has the routine's reps, and the reps stay", () => {
  assert.deepEqual(got(aimFor([12, 12], [[60, 12, 8], [60, 12, 8]])), [1, 62.5, 12]); assert.deepEqual(got(aimFor([12, 12], [[60, 12, 8], [60, 9, 8]])), [0, 60, 10]);
  assert.equal(aimFor([12, 10, 8], [[60, 12, 8], [60, 10, 8], [60, 8, 8]]).go, 1); assert.equal(aimFor([12, 10, 8], [[60, 12, 8], [60, 9, 8], [60, 9, 8]]).go, 0);
  assert.equal(aimFor([5, 5], [[60, 5, 8], [60, 5, 8]]).go, 1);
});
test("after a drop the reps go back to the routine's", () => assert.deepEqual(got(aimFor([8, 8, 8], [[60, 8, 9], [60, 6, 9], [60, 4, 9.5]])), [-1, 57.5, 8]));
test("the routine's reps without RPE", () => {
  assert.deepEqual(["steady", "balanced", "bold"].map(s => aimFor([8], [[60, 8]], null, s).go), [0, 0, 1]); assert.deepEqual(["steady", "balanced", "bold"].map(s => aimFor([8], [[60, 10]], null, s).go), [0, 1, 1]);
  assert.deepEqual(["steady", "balanced", "bold"].map(s => aimFor([8], [[60, 8]], [[60, 8]], s).go), [1, 1, 1]); assert.equal(aimFor([12], [[60, 9]], [[60, 9]]).go, 0);
});
test("reps Hevy overwrote with the last session are not taken as the routine's", () => {
  const r = (...n) => ({ id: "r1", exercises: [{ exercise_template_id: "bench", sets: [{ type: "warmup", reps: 10 }, ...n.map(reps => ({ type: "normal", weight_kg: 60, reps }))] }] }), log = [logged([[60, 10], [60, 9]])], had = { bench: [12, 12] };
  assert.deepEqual(E.remember(r(12, 12), log, {}), had); assert.deepEqual(E.remember(r(10, 9), log, had), had); assert.deepEqual(E.remember(r(8, 8), log, had), { bench: [8, 8] }); assert.deepEqual(E.remember(r(10, 9), log), { bench: [10, 9] });
  assert.deepEqual(E.remember(r(10, 9, 8), [logged([[60, 10], [60, 9], [60, 8]])], had), { bench: [12, 12, 12] });
  assert.deepEqual(E.withAims(r(10, 9), had).exercises[0].sets.map(s => s.reps), [10, 12, 12]);
  assert.deepEqual(E.cleanAims({ r1: { bench: [12, null], bad: ["x"], worse: 3 }, r2: [] }), { r1: { bench: [12, null] } });
});

test("a finished workout is compared with the last time each lift was done", () => {
  const ex = (id, title, ...sets) => ({ exercise_template_id: id, title, sets: sets.map(([weight_kg, reps, type = "normal"]) => ({ weight_kg, reps, type })) }), at = (id, d, ...exercises) => ({ id, start_time: new Date(now - d * 864e5).toISOString(), exercises });
  const w = at("w", 0, ex("bench", "Bench Press (Barbell)", [100, 1, "warmup"], [80, 8], [80, 7]), ex("row", "Row", [50, 8]), ex("curl", "Curl", [10, 10], [10, 9]), ex("dip", "Dip", [null, 12]), ex("asst", "Pull Up (Assisted)", [20, 8]), ex("new", "New", [5, 5]), ex("plank", "Plank", [null, null]));
  const old = [at("a", 9, ex("bench", "Bench Press (Barbell)", [77.5, 9], [77.5, 8]), ex("row", "Row", [50, 8]), ex("curl", "Curl", [10, 10]), ex("dip", "Dip", [null, 14]), ex("asst", "Pull Up (Assisted)", [25, 8])), at("b", 2, ex("bench", "Bench Press (Barbell)", [90, 3])), at("later", -1, ex("bench", "Bench Press (Barbell)", [120, 3]))];
  const v = same => Object.fromEntries(E.versus(w, [w, ...old], tpl, same).map(x => [x.e.exercise_template_id, x])), a = v(x => x.id === "a");
  assert.deepEqual(Object.keys(a), ["bench", "row", "curl", "dip", "asst", "new"]);
  assert.deepEqual([a.bench.kg, a.bench.go, a.bench.last.same], [2.5, 1, true]); assert.deepEqual([v().bench.kg, v().bench.go, v().bench.last.same], [-10, -1, false]);
  assert.equal(a.row.go, 0); assert.deepEqual([a.curl.sets, a.curl.go], [1, 1]); assert.deepEqual([a.dip.reps, a.dip.go], [-2, -1]);
  assert.deepEqual([a.asst.kg, a.asst.go], [-5, 1], "less help is better"); assert.deepEqual([a.new.go, a.new.last], [null, null]);
});
